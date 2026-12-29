import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCodexLog } from "../src/lib/codexUsage";
import { nextFilter, summarize, validFilter, type UsageSnapshot } from "../src/lib/usage";
import { createAgentUsageProvider } from "../src/data/usage";
import { barChart, barLayout } from "../src/art/patterns";
import { CLEAR, SERIES } from "../src/art/bitmap";
import { FIXTURES, tempDir } from "./helpers";

const CODEX = path.join(FIXTURES, "codex");
const SESSIONS = path.join(CODEX, "sessions", "2026", "11", "14");
const read = (f: string) => fs.readFileSync(path.join(SESSIONS, f), "utf8");
const now = new Date("2026-11-15T18:00:00Z");

describe("Codex log parsing", () => {
  it("uses per-response records and ignores the running totals beside them", () => {
    const records = parseCodexLog(read("rollout-2026-11-14T09-00-00-new.jsonl"));
    // resp_1 twice (deduped later), resp_2; the broken line and token_count events are skipped.
    expect(records.map((r) => [r.key, r.tokens])).toEqual([["codex:resp_1", 300], ["codex:resp_1", 300], ["codex:resp_2", 700]]);
  });

  it("falls back to growth of the running total in older logs", () => {
    // 1000, a repeat (adds 0), a null info, then 2500 (adds 1500).
    expect(parseCodexLog(read("rollout-2026-11-14T12-00-00-old.jsonl")).map((r) => r.tokens)).toEqual([1000, 1500]);
  });

  it("restarts counting when the running total drops", () => {
    const tc = (t: string, total: number) => JSON.stringify({ timestamp: t, type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: total } } } });
    expect(parseCodexLog([tc("2026-11-14T10:00:00Z", 500), tc("2026-11-14T10:01:00Z", 200)].join("\n")).map((r) => r.tokens)).toEqual([500, 200]);
  });
});

describe("combined usage", () => {
  const setup = () => {
    const configDir = tempDir();
    return { configDir, historyFile: path.join(configDir, "history.json") };
  };
  const provider = (opts: ReturnType<typeof setup>) =>
    createAgentUsageProvider({
      dirs: { claude: [path.join(FIXTURES, "claude", "projects")], codex: [path.join(CODEX, "sessions"), path.join(CODEX, "archived_sessions")] },
      ...opts,
    });

  it("reads both tools, including archived Codex sessions", async () => {
    const s = (await provider(setup()).load(now)) as UsageSnapshot;
    expect(s.sources).toEqual(["claude", "codex"]);
    expect(s.days).toEqual([
      { date: "2026-11-14", tokens: { claude: 1815, codex: 3500 } },
      { date: "2026-11-15", tokens: { claude: 1000, codex: 400 } },
    ]);
  });

  it("totals all tools or one", async () => {
    const s = (await provider(setup()).load(now)) as UsageSnapshot;
    expect(summarize(s, 2, "all")).toMatchObject({ today: 1400, lifetime: 6715, peakDay: 5315, shown: ["claude", "codex"] });
    expect(summarize(s, 2, "codex")).toMatchObject({ today: 400, lifetime: 3900, shown: ["codex"] });
    expect(summarize(s, 2, "all").chart.at(-1)?.bySource).toEqual([{ source: "claude", value: 1000 }, { source: "codex", value: 400 }]);
    expect(summarize(s, 2, "all").lanes).toEqual(["claude", "codex"]);
  });

  it("gives a tool idle for the whole chart window no lane", () => {
    const s: UsageSnapshot = {
      profile: { name: "", handle: "", badge: "", avatar: "none" },
      sources: ["claude", "codex"],
      days: [
        { date: "2026-11-01", tokens: { claude: 50, codex: 900 } },
        { date: "2026-11-15", tokens: { claude: 1000 } },
      ],
      today: "2026-11-15",
      syncedAt: new Date(0),
    };
    const v = summarize(s, 7, "all");
    expect(v.shown).toEqual(["claude", "codex"]);
    expect(v.lanes).toEqual(["claude"]);
    expect(v.chart.at(-1)?.bySource).toEqual([{ source: "claude", value: 1000 }]);
    expect(v.lifetime).toBe(1950);
    expect(summarize({ ...s, days: [] }, 7, "all").lanes).toEqual(["claude", "codex"]);
  });

  it("can be limited to some tools in config", async () => {
    const opts = setup();
    fs.writeFileSync(path.join(opts.configDir, "config.json"), JSON.stringify({ usage: { sources: ["codex"] } }));
    const s = (await provider(opts).load(now)) as UsageSnapshot;
    expect(s.sources).toEqual(["codex"]);
    expect(s.days.every((d) => d.tokens.claude === undefined)).toBe(true);
  });
});

describe("S key", () => {
  it("cycles ALL, then each tool", () => {
    expect(nextFilter("all", ["claude", "codex"])).toBe("claude");
    expect(nextFilter("claude", ["claude", "codex"])).toBe("codex");
    expect(nextFilter("codex", ["claude", "codex"])).toBe("all");
  });

  it("does nothing with a single tool, and drops a tool that disappeared", () => {
    expect(nextFilter("all", ["claude"])).toBe("all");
    expect(validFilter("codex", ["claude"])).toBe("all");
  });
});

describe("paired usage bars", () => {
  const look = { minBarFraction: 0.08, minPairedBarHeight: 2, toneOldest: 1, toneNewest: 1, ceilingGap: 1, ceilingDotStep: 2 };
  const column = (b: ReturnType<typeof barChart>, x: number) => Array.from({ length: b.height }, (_, y) => b.data[y * b.width + x]);

  it("keeps a 1:1000 source visible in its own lane", () => {
    const geometry = barLayout(9, 1, 2, 2, 1)!;
    const b = barChart(9, 101, [{
      today: false, bars: [{ value: 1.1e9, ink: SERIES }, { value: 1.1e6, ink: SERIES + 1 }],
    }], geometry, look);

    expect(column(b, 1).slice(1)).toEqual(Array(100).fill(SERIES));
    expect(column(b, 4).slice(1)).toEqual(Array(100).fill(CLEAR));
    expect(column(b, 6).slice(1)).toEqual([...Array(98).fill(CLEAR), SERIES + 1, SERIES + 1]);
  });

  it("keeps empty lanes clear and scales both sources against the same peak", () => {
    const geometry = barLayout(20, 2, 2, 2, 1)!;
    const b = barChart(20, 11, [
      { today: false, bars: [{ value: 100, ink: SERIES }, { value: 0, ink: SERIES + 1 }] },
      { today: true, bars: [{ value: 0, ink: SERIES }, { value: 50, ink: SERIES + 1 }] },
    ], geometry, look);

    expect(column(b, 1).slice(1)).toEqual(Array(10).fill(SERIES));
    expect(column(b, 6).slice(1)).toEqual(Array(10).fill(CLEAR));
    expect(column(b, 12).slice(1)).toEqual(Array(10).fill(CLEAR));
    expect(column(b, 17).slice(1)).toEqual([...Array(5).fill(CLEAR), ...Array(5).fill(SERIES + 1)]);
  });
});
