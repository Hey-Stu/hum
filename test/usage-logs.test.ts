import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dailyTotals, dedupe, parseLog, parseLogLine } from "../src/lib/claudeUsage";
import { mergeHistory, parseHistory } from "../src/lib/history";
import { summarize } from "../src/lib/usage";
import { createAgentUsageProvider } from "../src/data/usage";
import { claudeProjectDirs, codexSessionDirs } from "../src/data/config";
import { isUnavailable } from "../src/data/providers";
import type { UsageSnapshot } from "../src/lib/usage";
import { FIXTURES, tempDir } from "./helpers";

const PROJECTS = path.join(FIXTURES, "claude", "projects");
const MISSING = path.join(FIXTURES, "does-not-exist");
const now = new Date("2026-11-15T18:00:00Z");

describe("log parsing", () => {
  it("reads usage lines and skips everything else", () => {
    const records = parseLog(fs.readFileSync(path.join(PROJECTS, "-proj-a", "s1.jsonl"), "utf8"));
    // 3 copies of msg_1, msg_x (no requestId), msg_3; user, broken and summary lines skipped.
    expect(records).toHaveLength(5);
    expect(records.find((r) => r.key === null)?.tokens).toBe(5);
  });

  it("totals input + output + cache creation + cache read", () => {
    const line = JSON.stringify({ timestamp: "2026-11-14T10:00:00Z", requestId: "r", message: { id: "m", usage: { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } } });
    expect(parseLogLine(line)).toEqual({ key: "m:r", time: Date.parse("2026-11-14T10:00:00Z"), tokens: 10 });
  });

  it("keeps the largest copy of a streamed reply", () => {
    const a = { key: "m:r", time: 1, tokens: 100 };
    const b = { key: "m:r", time: 2, tokens: 900 };
    expect(dedupe([a, b, a])).toEqual([b]);
  });

  it("never dedupes records without both ids", () => {
    const r = { key: null, time: 1, tokens: 5 };
    expect(dedupe([r, r])).toHaveLength(2);
  });
});

describe("history", () => {
  it("keeps the larger value per day", () => {
    const { history, changed } = mergeHistory({ version: 2, days: { "2026-11-01": { claude: 50, codex: 7 }, "2026-11-02": { claude: 10 } } }, "claude", [
      { date: "2026-11-01", tokens: 20 },
      { date: "2026-11-02", tokens: 30 },
    ]);
    expect(changed).toBe(true);
    expect(history.days).toEqual({ "2026-11-01": { claude: 50, codex: 7 }, "2026-11-02": { claude: 30 } });
    expect(mergeHistory(history, "claude", [{ date: "2026-11-02", tokens: 30 }]).changed).toBe(false);
  });

  it("rejects malformed files and bad entries", () => {
    expect(parseHistory({ days: {} })).toBeNull();
    expect(parseHistory({ version: 2, days: { "2026-11-01": { claude: 5, other: 3 }, nope: { claude: 1 }, "2026-11-02": { codex: -1 } } })?.days).toEqual({ "2026-11-01": { claude: 5 } });
  });

  it("upgrades a version 1 (Claude only) file", () => {
    expect(parseHistory({ version: 1, days: { "2026-11-01": 5, nope: 3, "2026-11-02": -1 } })).toEqual({ version: 2, days: { "2026-11-01": { claude: 5 } } });
  });
});

describe("Claude usage provider", () => {
  const setup = () => {
    const configDir = tempDir();
    return { configDir, historyFile: path.join(configDir, "history.json") };
  };
  const load = async (opts: { configDir: string; historyFile: string }, dirs = [PROJECTS]) =>
    createAgentUsageProvider({ dirs: { claude: dirs }, ...opts }).load(now);
  const claudeDays = (s: UsageSnapshot) => s.days.map((d) => ({ date: d.date, tokens: d.tokens.claude ?? 0 }));

  it("dedupes across files, subagents and resumed sessions", async () => {
    const s = (await load(setup())) as UsageSnapshot;
    expect(isUnavailable(s)).toBe(false);
    // 2026-11-14: msg_1 1610 (largest copy, replayed in -proj-b) + msg_x 5 + subagent msg_2 200.
    expect(s.sources).toEqual(["claude"]);
    expect(claudeDays(s)).toEqual([
      { date: "2026-11-14", tokens: 1815 },
      { date: "2026-11-15", tokens: 1000 },
    ]);
    expect(summarize(s, 14)).toMatchObject({ today: 1000, lifetime: 2815, currentStreak: 2, peakDay: 1815 });
  });

  it("matches a daily total computed straight from the fixture logs", () => {
    const all = ["-proj-a/s1.jsonl", "-proj-a/s1/subagents/agent-a1.jsonl", "-proj-b/s2.jsonl"].flatMap((f) => parseLog(fs.readFileSync(path.join(PROJECTS, f), "utf8")));
    expect(dailyTotals(dedupe(all)).map((d) => d.tokens)).toEqual([1815, 1000]);
  });

  it("writes history and keeps days the logs no longer have", async () => {
    const opts = setup();
    fs.writeFileSync(opts.historyFile, JSON.stringify({ version: 1, days: { "2026-10-01": 5000, "2026-11-14": 9999 } }));
    const s = (await load(opts)) as UsageSnapshot;
    expect(claudeDays(s)).toEqual([
      { date: "2026-10-01", tokens: 5000 },
      { date: "2026-11-14", tokens: 9999 },
      { date: "2026-11-15", tokens: 1000 },
    ]);
    expect(summarize(s, 14)).toMatchObject({ lifetime: 15999, longestStreak: 2, peakDay: 9999 });
    expect(JSON.parse(fs.readFileSync(opts.historyFile, "utf8"))).toMatchObject({ version: 2, days: { "2026-11-15": { claude: 1000 } } });
  });

  it("does not rewrite history when nothing changed", async () => {
    const opts = setup();
    await load(opts);
    const before = fs.statSync(opts.historyFile).mtimeMs;
    fs.utimesSync(opts.historyFile, new Date(0), new Date(0));
    await load(opts);
    expect(fs.statSync(opts.historyFile).mtimeMs).toBe(0);
    expect(before).toBeGreaterThan(0);
  });

  it("shows history when the logs are gone", async () => {
    const opts = setup();
    await load(opts);
    const s = (await load(opts, [MISSING])) as UsageSnapshot;
    expect(claudeDays(s).map((d) => d.tokens)).toEqual([1815, 1000]);
  });

  it("is an empty state with no logs and no history", async () => {
    const s = await load(setup(), [MISSING]);
    expect(isUnavailable(s) && s.title).toBe("NO AGENT SESSIONS YET");
  });

  it("moves a corrupt history aside instead of overwriting it", async () => {
    const opts = setup();
    fs.writeFileSync(opts.historyFile, "{ not json");
    await load(opts);
    const aside = fs.readdirSync(opts.configDir).filter((f) => f.startsWith("history.json.corrupt-"));
    expect(aside).toHaveLength(1);
    expect(fs.readFileSync(path.join(opts.configDir, aside[0]), "utf8")).toBe("{ not json");
  });

  it("takes the profile from config, with neutral defaults", async () => {
    const opts = setup();
    expect(((await load(opts)) as UsageSnapshot).profile).toMatchObject({ name: "Your name", badge: "" });
    fs.writeFileSync(path.join(opts.configDir, "config.json"), JSON.stringify({ profile: { name: "Test User", handle: "@test", badge: "pro" } }));
    expect(((await load(opts)) as UsageSnapshot).profile).toEqual({ name: "Test User", handle: "@test", badge: "pro", avatar: "listener" });
  });

  it("takes the pet from config and ignores unknown ones", async () => {
    const opts = setup();
    const profileWith = async (avatar: unknown) => {
      fs.writeFileSync(path.join(opts.configDir, "config.json"), JSON.stringify({ profile: { avatar } }));
      return ((await load(opts)) as UsageSnapshot).profile.avatar;
    };
    expect(await profileWith("cat")).toBe("cat");
    expect(await profileWith("none")).toBe("none");
    expect(await profileWith("dragon")).toBe("listener");
  });
});

describe("log locations", () => {
  it("uses every CLAUDE_CONFIG_DIR entry", () => {
    expect(claudeProjectDirs({ CLAUDE_CONFIG_DIR: "/a, /b" })).toEqual(["/a/projects", "/b/projects"]);
  });

  it("finds Codex sessions under CODEX_HOME or ~/.codex", () => {
    expect(codexSessionDirs({ CODEX_HOME: "/c" })).toEqual(["/c/sessions", "/c/archived_sessions"]);
    expect(codexSessionDirs({}).map((d) => d.replace(process.env.HOME!, "~"))).toEqual(["~/.codex/sessions", "~/.codex/archived_sessions"]);
  });

  it("defaults to ~/.config/claude and ~/.claude", () => {
    const dirs = claudeProjectDirs({});
    expect(dirs.map((d) => d.replace(process.env.HOME!, "~"))).toEqual(["~/.config/claude/projects", "~/.claude/projects"]);
  });
});
