// User config and data locations. Nothing personal is hard-coded: name,
// handle, badge, weather location and calendar URL all come from
// `<configDir>/config.json`, read on every load so edits apply on R.
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { isAvatarChoice, type AvatarChoice } from "../lib/pets";
import { isSourceId, type SourceId } from "../lib/usage";
import type { TempUnit } from "../lib/weather";

export interface Profile {
  name: string;
  handle: string;
  badge: string;
  /** Pet shown beside the name, or "none". */
  avatar: AvatarChoice;
}

export interface WeatherConfig {
  latitude: number;
  longitude: number;
  label: string;
  unit: TempUnit;
}

export interface HumConfig {
  profile?: Partial<Profile>;
  weather?: WeatherConfig;
  agenda?: { icsUrl: string };
  /** Limits which agent tools are read; all detected tools when absent. */
  usage?: { sources?: SourceId[] };
}

/** Keys present in a settings edit replace that section’s known fields. Undefined clears them. */
export type SettingsPatch = Pick<HumConfig, "profile" | "weather" | "agenda">;

/** `$HUM_CONFIG_DIR`, else `$XDG_CONFIG_HOME/hum`, else `~/.config/hum`. */
export function configDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.HUM_CONFIG_DIR) return env.HUM_CONFIG_DIR;
  return path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "hum");
}

export const configFile = (dir: string) => path.join(dir, "config.json");
export const historyFile = (dir: string) => path.join(dir, "history.json");

/** "~/.config/hum/config.json" style path for hints on screen. */
export function tildify(p: string): string {
  const home = os.homedir();
  return p === home || p.startsWith(home + path.sep) ? "~" + p.slice(home.length) : p;
}

/**
 * Claude Code project log folders, like ccusage: every entry of
 * `$CLAUDE_CONFIG_DIR` (comma-separated) when set, else both
 * `~/.config/claude` and `~/.claude`. Each gets `/projects` appended.
 */
export function claudeProjectDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const roots = env.CLAUDE_CONFIG_DIR?.trim()
    ? env.CLAUDE_CONFIG_DIR.split(",").map((s) => s.trim()).filter(Boolean)
    : [path.join(os.homedir(), ".config", "claude"), path.join(os.homedir(), ".claude")];
  return [...new Set(roots.map((r) => path.resolve(r, "projects")))];
}

/** Codex session folders: `$CODEX_HOME` (default `~/.codex`) `sessions/` and `archived_sessions/`. */
export function codexSessionDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const home = env.CODEX_HOME?.trim() || path.join(os.homedir(), ".codex");
  return [path.resolve(home, "sessions"), path.resolve(home, "archived_sessions")];
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Keeps only well-formed fields; anything missing or invalid is "not configured". */
export function parseConfig(raw: unknown): HumConfig {
  if (typeof raw !== "object" || raw === null) return {};
  const r = raw as Record<string, Record<string, unknown> | undefined>;
  const out: HumConfig = {};
  if (r.profile && typeof r.profile === "object") {
    out.profile = {
      name: str(r.profile.name), handle: str(r.profile.handle), badge: str(r.profile.badge),
      avatar: isAvatarChoice(r.profile.avatar) ? r.profile.avatar : undefined,
    };
  }
  const w = r.weather;
  if (w && typeof w === "object") {
    const latitude = num(w.latitude);
    const longitude = num(w.longitude);
    if (latitude !== undefined && longitude !== undefined && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
      out.weather = { latitude, longitude, label: str(w.label) ?? `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`, unit: w.unit === "F" ? "F" : "C" };
    }
  }
  const icsUrl = r.agenda && typeof r.agenda === "object" ? str(r.agenda.icsUrl) : undefined;
  if (icsUrl) out.agenda = { icsUrl };
  const sources = r.usage && typeof r.usage === "object" ? r.usage.sources : undefined;
  if (Array.isArray(sources)) out.usage = { sources: sources.filter(isSourceId) };
  return out;
}

async function readConfigJson(dir: string): Promise<unknown> {
  let text: string;
  try {
    text = await fs.readFile(configFile(dir), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw err;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${tildify(configFile(dir))} is not valid JSON`);
  }
}

/** Reads the config; a missing file is an empty config, a broken one throws. */
export async function readConfig(dir: string): Promise<HumConfig> {
  return parseConfig(await readConfigJson(dir));
}

/** Merge settings into the latest config and publish it atomically. */
export async function saveConfig(dir: string, patch: SettingsPatch): Promise<void> {
  const current = await readConfigJson(dir);
  if (typeof current !== "object" || current === null || Array.isArray(current)) {
    throw new Error(`${tildify(configFile(dir))} must contain a JSON object`);
  }
  const raw = current as Record<string, unknown>;
  for (const key of ["profile", "weather", "agenda"] as const) {
    if (!(key in patch)) continue;
    const section = raw[key];
    const next = typeof section === "object" && section !== null && !Array.isArray(section)
      ? { ...section } as Record<string, unknown>
      : {};
    const fields = key === "profile" ? ["name", "handle", "badge", "avatar"]
      : key === "weather" ? ["label", "latitude", "longitude", "unit"]
      : ["icsUrl"];
    for (const field of fields) delete next[field];
    Object.assign(next, patch[key]);
    if (Object.keys(next).length > 0) raw[key] = next;
    else delete raw[key];
  }

  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const temp = path.join(dir, `config-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temp, JSON.stringify(raw, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    await fs.rename(temp, configFile(dir));
  } finally {
    await fs.rm(temp, { force: true }).catch(() => {});
  }
}
