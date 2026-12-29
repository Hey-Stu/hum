#!/usr/bin/env node
// `hum`: start the dashboard from any folder. Install it once with a symlink
// on PATH: ln -s "$PWD/bin/hum.mjs" "$(pnpm bin -g)/hum"
//
// - In a Rex pane, `hum` opens hum as a side pane beside it: a right column
//   (HUM_SIDE_WIDTH, default 42%) with hum on top (HUM_SIDE_HEIGHT, default
//   52%) and a shell below. If this window already has one, it is focused.
// - Elsewhere, or with `hum --here`, it runs in the current pane.
// Uses this repo's own Pixel (never a global one) and builds dist/ first if
// it is missing. Q in hum quits it.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fs.realpathSync(fileURLToPath(import.meta.url));
const ROOT = path.resolve(path.dirname(SELF), "..");
const LABEL = "hum";
const bin = (name) => path.join(ROOT, "node_modules", ".bin", name);
const args = process.argv.slice(2);
const here = args.includes("--here");

function fail(message) {
  console.error(`hum: ${message}`);
  process.exit(1);
}

function rex(...rexArgs) {
  const r = spawnSync("rex", rexArgs, { encoding: "utf8" });
  if (r.error || r.status !== 0) fail(`rex ${rexArgs[0]} failed: ${(r.stderr || r.error?.message || "").trim()}`);
  return r.stdout;
}

function percent(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 10 || value > 90) fail(`${name} must be a whole percent from 10 to 90`);
  return value;
}

function openSidePane(block) {
  const width = percent("HUM_SIDE_WIDTH", 42);
  const height = percent("HUM_SIDE_HEIGHT", 52);
  const { blocks } = JSON.parse(rex("block", "ls", "--json", "--short=false"));
  const window = blocks.find((b) => b.block_id === block)?.window_id;
  const existing = blocks.find((b) => b.window_id === window && b.label === LABEL);
  if (existing) {
    rex("focus", existing.block_id);
    return;
  }
  const created = JSON.parse(rex(
    "split", "-b", block, "--split=right", "--ratio", String(width), "--focus=false", "--label", LABEL, "--json",
    "--", process.execPath, SELF, "--here",
  ));
  const pane = created.block_ids?.[0];
  if (!pane) fail("rex split did not return a pane id");
  rex("split", "-b", pane, "--split=below", "--ratio", String(100 - height), "--focus=false", "-c", process.cwd());
}

function runHere() {
  if (!fs.existsSync(path.join(ROOT, "dist", "main.js"))) {
    const build = spawnSync(bin("tsc"), ["-p", "tsconfig.build.json"], { cwd: ROOT, stdio: "inherit" });
    if (build.status !== 0) process.exit(build.status ?? 1);
  }
  const app = spawn(bin("pixel"), [ROOT, "--", ...args.filter((a) => a !== "--here")], { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => app.kill(signal));
  app.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}

if (process.env.REX_BLOCK && !here) openSidePane(process.env.REX_BLOCK);
else runHere();
