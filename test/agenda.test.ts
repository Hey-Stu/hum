import { describe, expect, it } from "vitest";
import { buildAgenda, formatTimeRange, type AgendaEvent } from "../src/lib/agenda";
import { loadAgenda } from "../src/data/mock/agenda";

const ev = (id: string, start: Date, minutes: number): AgendaEvent => ({
  id,
  title: id,
  start,
  end: new Date(start.getTime() + minutes * 60_000),
});
const d = (day: number, h: number, m = 0) => new Date(2026, 10, day, h, m);
const now = d(16, 11, 0);

describe("buildAgenda", () => {
  const events = [
    ev("later", d(16, 15), 60),
    ev("past", d(16, 9), 30),
    ev("now", d(16, 10, 45), 30),
    ev("next", d(16, 13), 30),
    ev("tomorrow-b", d(17, 12), 30),
    ev("tomorrow-a", d(17, 9), 30),
    ev("in-3-days", d(19, 9), 30),
    ev("in-4-days", d(20, 9), 30),
    ev("yesterday", d(15, 9), 30),
  ];
  const view = buildAgenda(events, now, 3);

  it("lists today's events in order with past / now / next / later status", () => {
    expect(view.today.map((i) => [i.event.id, i.status])).toEqual([
      ["past", "past"],
      ["now", "now"],
      ["next", "next"],
      ["later", "later"],
    ]);
  });

  it("groups the next N days by date and leaves out older and later events", () => {
    expect(view.upcoming.map((g) => [g.date, g.events.map((e) => e.id)])).toEqual([
      ["2026-11-17", ["tomorrow-a", "tomorrow-b"]],
      ["2026-11-19", ["in-3-days"]],
    ]);
  });

  it("treats an event ending exactly now as past", () => {
    const v = buildAgenda([ev("just-ended", d(16, 10, 30), 30)], now, 3);
    expect(v.today[0].status).toBe("past");
  });

  it("supports the empty state: nothing today, next event after today", () => {
    const v = buildAgenda([ev("tomorrow", d(17, 9), 30)], now, 3);
    expect(v.today).toEqual([]);
    expect(v.nextAfterToday?.id).toBe("tomorrow");
    expect(buildAgenda([], now, 3)).toEqual({ today: [], upcoming: [], nextAfterToday: null });
  });
});

describe("formatTimeRange", () => {
  it("drops the repeated AM/PM within one half of the day", () => {
    expect(formatTimeRange(d(16, 9), d(16, 9, 30))).toBe("9:00 – 9:30 AM");
    expect(formatTimeRange(d(16, 11, 30), d(16, 13))).toBe("11:30 AM – 1:00 PM");
  });
});

describe("mock agenda", () => {
  it("always has a current and a next event today, and an empty mode", () => {
    const at = d(16, 14, 7);
    const v = buildAgenda(loadAgenda(at).events, at, 3);
    expect(v.today.some((i) => i.status === "now")).toBe(true);
    expect(v.today.some((i) => i.status === "next")).toBe(true);
    expect(v.upcoming.length).toBeGreaterThan(0);
    expect(buildAgenda(loadAgenda(at, true).events, at, 3).today).toEqual([]);
  });
});
