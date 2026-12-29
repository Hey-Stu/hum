// Agenda model and display logic. Pure, no engine imports.
import { formatClock, isoDate } from "./format";

export interface AgendaEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  location?: string;
  /** Date-only event: starts at local midnight, no clock time. */
  allDay?: boolean;
}

export interface AgendaSnapshot {
  events: AgendaEvent[];
  syncedAt: Date;
}

export type EventStatus = "past" | "now" | "next" | "later" | "all-day";

export interface TodayItem {
  event: AgendaEvent;
  status: EventStatus;
}

export interface UpcomingDay {
  /** Local date, "YYYY-MM-DD". */
  date: string;
  events: AgendaEvent[];
}

export interface AgendaView {
  today: TodayItem[];
  upcoming: UpcomingDay[];
  /** First event after today, for the empty state. */
  nextAfterToday: AgendaEvent | null;
}

const byStart = (a: AgendaEvent, b: AgendaEvent) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime();

/**
 * Splits events into today's list (with past/now/next/later status) and the
 * following `upcomingDays` days, grouped by date. "Today" is the local
 * calendar date of `now`; an event belongs to the day it starts on.
 */
export function buildAgenda(events: AgendaEvent[], now: Date, upcomingDays: number): AgendaView {
  const today = isoDate(now);
  const sorted = [...events].sort(byStart);
  const t = now.getTime();

  // Timed events belong to the day they start; all-day events to every day they cover.
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const coversToday = (e: AgendaEvent) => e.start.getTime() < dayStart + 86_400_000 && e.end.getTime() > dayStart;
  const todays = sorted.filter((e) => (e.allDay ? coversToday(e) : isoDate(e.start) === today));
  let nextAssigned = false;
  const todayItems: TodayItem[] = todays.map((event) => {
    let status: EventStatus;
    if (event.allDay) status = "all-day";
    else if (event.end.getTime() <= t) status = "past";
    else if (event.start.getTime() <= t) status = "now";
    else if (!nextAssigned) {
      status = "next";
      nextAssigned = true;
    } else status = "later";
    return { event, status };
  });

  const later = sorted.filter((e) => isoDate(e.start) > today);
  const lastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + upcomingDays);
  const groups = new Map<string, AgendaEvent[]>();
  for (const e of later) {
    if (e.start.getTime() >= lastDay.getTime() + 86_400_000) continue;
    const key = isoDate(e.start);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return {
    today: todayItems,
    upcoming: [...groups].map(([date, evs]) => ({ date, events: evs })),
    nextAfterToday: later[0] ?? null,
  };
}

export const ALL_DAY_LABEL = "ALL DAY";

/** "9:00 – 9:30 AM", or "11:30 AM – 1:00 PM" across noon; "ALL DAY" for all-day events. */
export function formatEventTime(e: AgendaEvent): string {
  return e.allDay ? ALL_DAY_LABEL : formatTimeRange(e.start, e.end);
}

/** "9:00 – 9:30 AM", or "11:30 AM – 1:00 PM" across noon. */
export function formatTimeRange(start: Date, end: Date): string {
  const a = formatClock(start);
  const b = formatClock(end);
  const sameHalf = a.slice(-2) === b.slice(-2);
  return `${sameHalf ? a.slice(0, -3) : a} – ${b}`;
}
