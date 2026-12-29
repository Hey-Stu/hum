import { describe, expect, it } from "vitest";
import { currentStreak, longestStreak, type DayUsage } from "../src/lib/streak";
import { summarize } from "../src/lib/usage";
import { loadUsage } from "../src/data/mock/usage";
import { isoDate } from "../src/lib/format";

const days = (spec: Record<string, number>): DayUsage[] => Object.entries(spec).map(([date, tokens]) => ({ date, tokens }));

describe("streaks", () => {
  const d = days({
    "2026-11-01": 5, "2026-11-02": 5, "2026-11-03": 5, "2026-11-04": 5, // run of 4
    "2026-11-05": 0, // zero-usage day breaks it
    "2026-11-06": 5, "2026-11-07": 5,
    // 11-08 missing entirely also breaks it
    "2026-11-09": 5, "2026-11-10": 5, "2026-11-11": 5,
  });

  it("finds the longest run of consecutive active days", () => {
    expect(longestStreak(d)).toBe(4);
    expect(longestStreak([])).toBe(0);
  });

  it("counts the current streak ending today", () => {
    expect(currentStreak(d, "2026-11-11")).toBe(3);
  });

  it("keeps the streak alive when today has no usage yet", () => {
    expect(currentStreak([...d, { date: "2026-11-12", tokens: 0 }], "2026-11-12")).toBe(3);
  });

  it("is zero once a full day is missed", () => {
    expect(currentStreak(d, "2026-11-13")).toBe(0);
  });

  it("crosses month boundaries and ignores input order", () => {
    const x = days({ "2026-12-01": 1, "2026-11-30": 1, "2026-11-29": 1 });
    expect(currentStreak(x, "2026-12-01")).toBe(3);
    expect(longestStreak(x)).toBe(3);
  });
});

describe("mock data summary", () => {
  it("produces a 90 day current streak and a 14 day chart", () => {
    const now = new Date(2026, 10, 16, 9, 0);
    const v = summarize(loadUsage(now), 14);
    expect(v.currentStreak).toBe(90);
    expect(v.longestStreak).toBe(90);
    expect(v.chart).toHaveLength(14);
    expect(v.chart.at(-1)?.date).toBe(isoDate(now));
  });
});

describe("calendar gaps", () => {
  it("fills days without usage in the chart and the 7-day total", () => {
    const v = summarize({ profile: { name: "", handle: "", badge: "", avatar: "listener" }, sources: ["claude"], today: "2026-11-16",
      days: days({ "2026-11-01": 100, "2026-11-10": 5, "2026-11-14": 3, "2026-11-16": 2 }).map((d) => ({ date: d.date, tokens: { claude: d.tokens } })), syncedAt: new Date() }, 4);
    expect(v.chart.map((d) => [d.date, d.total])).toEqual([["2026-11-13", 0], ["2026-11-14", 3], ["2026-11-15", 0], ["2026-11-16", 2]]);
    expect(v.last7).toBe(10);
    expect(v.lifetime).toBe(110);
  });
});
