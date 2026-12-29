#!/usr/bin/env node
// pnpm dev: build, run the app in this terminal pane with Pixel's runtime,
// and restart it whenever src/ or assets/ change.
//
// - Kills any previous `pnpm dev` (and its app) first, via .dev.pid. Pixel
//   would otherwise attach a second launch on the same tty as a tab.
// - Build output and app stderr go to debug.log, never to the screen.
// - Q / ctrl+c in the app quits it cleanly (exit 0) and ends pnpm dev.
//   A crash keeps the watcher running; save a file to try again.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PID_FILE = path.join(ROOT, ".dev.pid");
const LOG_FILE = path.join(ROOT, "debug.log");
const PIXEL = path.join(ROOT, "node_modules", ".bin", "pixel");
const TSC = path.join(ROOT, "node_modules", ".bin", "tsc");
const WATCH = ["src", "assets"].map((d) => path.join(ROOT, d));
const STOP_TIMEOUT_MS = 4000;
// Undo what a killed graphics app may leave behind: kitty images, alt
// screen, hidden cursor, mouse reporting, kitty keyboard mode.
const TERMINAL_RESET = "\x1b_Ga=d,d=A,q=2\x1b\\\x1b[?1016l\x1b[?1006l\x1b[?1003l\x1b[?1002l\x1b[?1000l\x1b[<u\x1b[?25h\x1b[?1049l";

const log = (msg) => fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} [dev] ${msg}\n`);
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A stale .dev.pid can point at a PID the OS has since reused. Only touch
// processes whose command line is our dev runner or Pixel for this project.
function ours(pid) {
  const r = spawnSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" });
  const cmd = r.stdout?.trim() ?? "";
  return cmd.includes(path.join("scripts", "dev.mjs")) || (cmd.includes("pixel") && cmd.includes(ROOT));
}

async function killPid(pid, label) {
  if (!pid || !alive(pid)) return;
  if (!ours(pid)) {
    log(`ignoring stale ${label} pid ${pid}: not ours`);
    return;
  }
  log(`stopping ${label} ${pid}`);
  try {
    process.kill(pid, "SIGTERM");
  } catch {}
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (alive(pid) && Date.now() < deadline) await sleep(50);
  if (alive(pid)) {
    log(`${label} ${pid} ignored SIGTERM; killing`);
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
}

async function killPrevious() {
  let prev;
  try {
    prev = JSON.parse(fs.readFileSync(PID_FILE, "utf8"));
  } catch {
    return;
  }
  if (prev.dev && prev.dev !== process.pid) await killPid(prev.dev, "previous dev runner");
  await killPid(prev.app, "previous app");
}

let app = null; // { child, exited: Promise<number> }
let restarting = false;
let shuttingDown = false;

function writePids() {
  fs.writeFileSync(PID_FILE, JSON.stringify({ dev: process.pid, app: app?.child.pid ?? null }));
}

function build() {
  const started = Date.now();
  // Start from a clean dist/ so deleted or moved source files can't leave
  // stale modules behind (e.g. dist/data/mock.js shadowing data/mock/index.js).
  // The running app has already loaded its modules, so this is safe.
  fs.rmSync(path.join(ROOT, "dist"), { recursive: true, force: true });
  const out = fs.openSync(LOG_FILE, "a");
  const result = spawnSync(TSC, ["-p", "tsconfig.build.json"], { cwd: ROOT, stdio: ["ignore", out, out] });
  fs.closeSync(out);
  log(`build ${result.status === 0 ? "ok" : "FAILED"} in ${Date.now() - started}ms`);
  return result.status === 0;
}

function launch() {
  const err = fs.openSync(LOG_FILE, "a");
  const child = spawn(PIXEL, ["."], { cwd: ROOT, stdio: ["inherit", "inherit", err] });
  fs.closeSync(err);
  const exited = new Promise((resolve) => child.on("exit", (code, signal) => resolve(code ?? (signal ? 128 : 1))));
  app = { child, exited };
  writePids();
  log(`app started ${child.pid}`);
  exited.then((code) => {
    if (app?.child !== child) return;
    app = null;
    writePids();
    log(`app exited ${code}`);
    if (restarting || shuttingDown) return;
    if (code === 0) return shutdown(0);
    process.stdout.write(TERMINAL_RESET);
    process.stdout.write(`\napp exited with code ${code}; see debug.log. Save a file to restart, ctrl+c to stop.\n`);
  });
}

async function stopApp() {
  if (!app) return;
  const { child, exited } = app;
  try {
    child.kill("SIGTERM");
  } catch {}
  const timedOut = await Promise.race([exited.then(() => false), sleep(STOP_TIMEOUT_MS).then(() => true)]);
  if (timedOut) {
    log(`app ${child.pid} did not stop; killing`);
    try {
      child.kill("SIGKILL");
    } catch {}
    await exited;
    process.stdout.write(TERMINAL_RESET);
  }
}

async function restart(reason) {
  if (restarting || shuttingDown) return;
  restarting = true;
  log(`change: ${reason}`);
  if (build()) {
    await stopApp();
    launch();
  } else if (!app) {
    process.stdout.write("build failed; see debug.log\n");
  }
  restarting = false;
}

async function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const w of watchers) w.close();
  await stopApp();
  try {
    const pids = JSON.parse(fs.readFileSync(PID_FILE, "utf8"));
    if (pids.dev === process.pid) fs.unlinkSync(PID_FILE);
  } catch {}
  log(`dev runner exiting ${code}`);
  process.exit(code);
}

for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, () => shutdown(0));

await killPrevious();
writePids();
log("dev runner started");

let timer = null;
let changed = "";
const watchers = WATCH.filter((d) => fs.existsSync(d)).map((dir) =>
  fs.watch(dir, { recursive: true }, (_event, file) => {
    changed = path.join(path.basename(dir), String(file ?? ""));
    clearTimeout(timer);
    timer = setTimeout(() => restart(changed), 150);
  }),
);

if (build()) launch();
else process.stdout.write("build failed; see debug.log. Save a file to retry.\n");
