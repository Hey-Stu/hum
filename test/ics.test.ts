import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { eventsFromIcs } from "../src/lib/ics";
import { buildAgenda, formatEventTime } from "../src/lib/agenda";
import { createIcsProvider, normalizeIcsUrl } from "../src/data/agenda";
import { isUnavailable } from "../src/data/providers";
import type { AgendaSnapshot } from "../src/lib/agenda";
import { fakeFetch, fixture, tempDir } from "./helpers";

// Tests run with TZ=UTC (vitest.config.ts), so local times below are UTC.
const ics = fixture("calendar.ics");
const from = new Date("2026-11-16T00:00:00Z");
const to = new Date("2026-12-01T00:00:00Z");
const iso = (d: Date) => d.toISOString();

describe("eventsFromIcs", () => {
  const events = eventsFromIcs(ics, from, to);
  const titled = (title: string) => events.filter((e) => e.title === title);

  it("expands recurrences with EXDATE and moved occurrences", () => {
    // Weekly on Mondays 10:00 in the feed's VTIMEZONE (CET, UTC+1 in November);
    // 11-23 is excluded, 11-30 moved to 14:00.
    expect(titled("Weekly sync").map((e) => iso(e.start))).toEqual(["2026-11-16T09:00:00.000Z"]);
    expect(titled("Weekly sync (moved)").map((e) => iso(e.start))).toEqual(["2026-11-30T13:00:00.000Z"]);
  });

  it("follows the feed's VTIMEZONE across DST", () => {
    const october = eventsFromIcs(ics, new Date("2026-10-05T00:00:00Z"), new Date("2026-10-06T00:00:00Z"));
    expect(october.map((e) => iso(e.start))).toEqual(["2026-10-05T08:00:00.000Z"]); // CEST, UTC+2
  });

  it("resolves an IANA TZID with no VTIMEZONE", () => {
    expect(iso(titled("Call with New York")[0].start)).toBe("2026-11-18T14:00:00.000Z");
  });

  it("keeps floating times local and UTC times exact", () => {
    expect(iso(titled("Lunch")[0].start)).toBe("2026-11-16T12:00:00.000Z");
    expect(titled("Standalone")[0]).toMatchObject({ location: "Room 1", end: new Date("2026-11-16T09:30:00Z") });
  });

  it("marks all-day events", () => {
    const [holiday] = titled("Holiday");
    expect(holiday.allDay).toBe(true);
    expect(formatEventTime(holiday)).toBe("ALL DAY");
  });

  it("drops cancelled and out-of-range events", () => {
    expect(titled("Cancelled meeting")).toHaveLength(0);
    expect(titled("Long gone")).toHaveLength(0);
  });

  it("handles CRLF line endings", () => {
    expect(eventsFromIcs(ics.replace(/\n/g, "\r\n"), from, to)).toHaveLength(events.length);
  });

  it("throws on garbage", () => {
    expect(() => eventsFromIcs("<html>not a calendar</html>", from, to)).toThrow();
  });
});

describe("all-day events in the agenda", () => {
  it("show all day without taking NOW or NEXT", () => {
    const events = eventsFromIcs(ics, from, to);
    const view = buildAgenda(events, new Date("2026-11-17T09:00:00Z"), 3);
    expect(view.today.map((i) => [i.event.title, i.status])).toEqual([["Holiday", "all-day"]]);
  });
});

describe("ICS provider", () => {
  const configured = (icsUrl: string) => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ agenda: { icsUrl } }));
    return dir;
  };
  const now = new Date("2026-11-16T08:00:00Z");

  it("loads the feed and rewrites webcal://", async () => {
    const f = fakeFetch(ics);
    const s = (await createIcsProvider({ configDir: configured("webcal://cal.example.com/secret-token/basic.ics"), fetch: f.fetch }).load(now)) as AgendaSnapshot;
    expect(f.urls).toEqual(["https://cal.example.com/secret-token/basic.ics"]);
    expect(s.events.length).toBeGreaterThan(0);
  });

  it("never puts the URL's secret in errors", async () => {
    const p = createIcsProvider({ configDir: configured("https://cal.example.com/secret-token/basic.ics"), fetch: fakeFetch("", 404).fetch });
    const err = await p.load(now).catch((e: Error) => e);
    expect(String(err)).toContain("cal.example.com");
    expect(String(err)).not.toContain("secret-token");
  });

  it("is an empty state without a URL", async () => {
    const s = await createIcsProvider({ configDir: tempDir(), fetch: fakeFetch("").fetch }).load(now);
    expect(isUnavailable(s) && s.title).toBe("NO CALENDAR SET");
  });

  it("normalizes webcal URLs", () => {
    expect(normalizeIcsUrl("WEBCAL://x.y/z.ics")).toBe("https://x.y/z.ics");
    expect(normalizeIcsUrl("https://x.y/z.ics")).toBe("https://x.y/z.ics");
  });
});

describe("long-running recurrences", () => {
  const cal = (body: string) => `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//hum//test//EN\n${body}\nEND:VCALENDAR\n`;
  const daily = `BEGIN:VEVENT
UID:daily@hum
DTSTAMP:20180101T000000Z
DTSTART;TZID=America/New_York:20180102T090000
DTEND;TZID=America/New_York:20180102T091500
RRULE:FREQ=DAILY
SUMMARY:Daily since 2018
END:VEVENT`;

  it("returns exactly the occurrences inside the window", () => {
    const events = eventsFromIcs(cal(daily), new Date("2026-11-16T00:00:00Z"), new Date("2026-11-19T00:00:00Z"));
    expect(events.map((e) => iso(e.start))).toEqual(["2026-11-16T14:00:00.000Z", "2026-11-17T14:00:00.000Z", "2026-11-18T14:00:00.000Z"]);
  });

  it("keeps an old occurrence that was moved into the window", () => {
    const moved = `BEGIN:VEVENT
UID:daily@hum
DTSTAMP:20180101T000000Z
RECURRENCE-ID;TZID=America/New_York:20200101T090000
DTSTART;TZID=America/New_York:20261116T120000
DTEND;TZID=America/New_York:20261116T130000
SUMMARY:Moved from 2020
END:VEVENT`;
    const events = eventsFromIcs(cal(`${daily}\n${moved}`), new Date("2026-11-16T00:00:00Z"), new Date("2026-11-17T00:00:00Z"));
    expect(events.map((e) => [e.title, iso(e.start)])).toEqual([
      ["Daily since 2018", "2026-11-16T14:00:00.000Z"],
      ["Moved from 2020", "2026-11-16T17:00:00.000Z"],
    ]);
  });
});
