// iCalendar (.ics) to agenda events, using ical.js for parsing and recurrence
// (RRULE, RDATE, EXDATE, RECURRENCE-ID overrides). Pure, no engine or network.
// ical.js ships ESM types but also a CommonJS build (module.exports = ICAL);
// this project compiles to CommonJS, so load that build with typed require.
type IcalModule = typeof import("ical.js", { with: { "resolution-mode": "import" } }).default;
const ICAL: IcalModule = require("ical.js");
import type { AgendaEvent } from "./agenda";

type Time = InstanceType<typeof ICAL.Time>;
type Event = InstanceType<typeof ICAL.Event>;

/** Safety cap on occurrences walked per recurring event (e.g. a daily since 2010 is ~6k). */
const MAX_ITERATIONS = 50_000;

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

/** Offset of `tz` from UTC at instant `ts`, in ms. */
function tzOffset(ts: number, tz: string): number {
  let fmt = formatters.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    });
    formatters.set(tz, fmt);
  }
  const parts = fmt.formatToParts(new Date(ts));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - Math.floor(ts / 1000) * 1000;
}

/** Wall-clock time in an IANA zone to an instant. */
function zonedToDate(t: Time, tz: string): Date {
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  let ts = wall - tzOffset(wall, tz);
  const second = tzOffset(ts, tz);
  if (wall - second !== ts) ts = wall - second; // crossed a DST change
  return new Date(ts);
}

/**
 * ICAL.Time to a JS Date. Dates (all-day) and floating times are local.
 * A TZID with no VTIMEZONE in the feed leaves ical.js with a floating time;
 * if the TZID is an IANA name, resolve it with Intl instead.
 */
function toDate(t: Time, tzid: string | null): Date {
  if (t.isDate) return new Date(t.year, t.month - 1, t.day);
  if (tzid && t.zone === ICAL.Timezone.localTimezone) {
    try {
      return zonedToDate(t, tzid);
    } catch {
      // Not an IANA name either: treat as floating.
    }
  }
  return t.toJSDate();
}

const tzidOf = (e: Event, prop: "dtstart" | "dtend"): string | null => {
  const v = e.component.getFirstProperty(prop)?.getParameter("tzid");
  return typeof v === "string" ? v : null;
};

const cancelled = (e: Event) => String(e.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";

function toAgendaEvent(e: Event, start: Time, end: Time): AgendaEvent | null {
  if (cancelled(e)) return null;
  const allDay = start.isDate;
  const s = toDate(start, tzidOf(e, "dtstart"));
  let en = toDate(end, tzidOf(e, "dtend") ?? tzidOf(e, "dtstart"));
  if (en.getTime() <= s.getTime()) en = allDay ? new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1) : s;
  const title = e.summary?.trim() || "(No title)";
  const location = e.location?.trim() || undefined;
  return { id: `${e.uid ?? title}@${s.toISOString()}`, title, start: s, end: en, ...(location ? { location } : {}), ...(allDay ? { allDay } : {}) };
}

/** Events overlapping [from, to), with recurring events expanded. Throws on unparsable input. */
export function eventsFromIcs(text: string, from: Date, to: Date): AgendaEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  const vevents = root.name === "vevent" ? [root] : root.getAllSubcomponents("vevent");
  const masters = new Map<string, Event>();
  const singles: Event[] = [];
  const exceptions: Event[] = [];
  for (const v of vevents) {
    const e = new ICAL.Event(v);
    if (!e.startDate) continue;
    if (e.isRecurrenceException()) exceptions.push(e);
    else if (e.isRecurring() && e.uid) masters.set(e.uid, e);
    else singles.push(e);
  }
  for (const ex of exceptions) {
    const master = masters.get(ex.uid);
    if (master) master.relateException(ex);
    else singles.push(ex);
  }

  const out: AgendaEvent[] = [];
  const overlaps = (ev: AgendaEvent) => ev.end.getTime() > from.getTime() && ev.start.getTime() < to.getTime();
  for (const e of singles) {
    const ev = toAgendaEvent(e, e.startDate, e.endDate);
    if (ev && overlaps(ev)) out.push(ev);
  }
  for (const master of masters.values()) {
    if (cancelled(master)) continue;
    const it = master.iterator();
    const tz = tzidOf(master, "dtstart");
    // Wall-clock time read as UTC is within a day of the real instant, so
    // occurrences that end more than a day before the window are skipped
    // without the costly zone and override lookups. ical.js keys `exceptions`
    // (RECURRENCE-ID overrides) by id; overrides of skipped occurrences are
    // added below, since one can move an old occurrence into the window.
    const wallOf = (t: Time) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
    const duration = master.endDate.toUnixTime() - master.startDate.toUnixTime();
    const skipBefore = from.getTime() - DAY_MS - Math.max(0, duration) * 1000;
    for (const ex of Object.values(master.exceptions as unknown as Record<string, Event>)) {
      if (!ex.recurrenceId || wallOf(ex.recurrenceId) >= skipBefore) continue;
      const ev = toAgendaEvent(ex, ex.startDate, ex.endDate);
      if (ev && overlaps(ev)) out.push(ev);
    }
    for (let i = 0, next = it.next(); next && i < MAX_ITERATIONS; i++, next = it.next()) {
      const wall = wallOf(next);
      if (wall < skipBefore) continue;
      if (wall - DAY_MS >= to.getTime() || toDate(next, tz).getTime() >= to.getTime()) break;
      const d = master.getOccurrenceDetails(next);
      const ev = toAgendaEvent(d.item, d.startDate, d.endDate);
      if (ev && overlaps(ev)) out.push(ev);
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}
