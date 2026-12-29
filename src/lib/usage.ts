import type { AvatarChoice } from "./pets";
import { fromIsoDate, isoDate } from "./format";
import { currentStreak, longestStreak, type DayUsage } from "./streak";

/**
 * Agent tools whose usage is read, in lane order (left first). Each
 * normalises to "total tokens processed" (see the parsers in this folder).
 */
export const SOURCES = ["claude", "codex"] as const;
export type SourceId = (typeof SOURCES)[number];
export const SOURCE_LABELS: Record<SourceId, string> = { claude: "CLAUDE", codex: "CODEX" };
export const isSourceId = (v: unknown): v is SourceId => (SOURCES as readonly unknown[]).includes(v);

/** What the Usage screen shows: every source combined, or one. */
export type UsageFilter = "all" | SourceId;

/** One local calendar day, tokens per source. */
export interface SourceDay {
  date: string;
  tokens: Partial<Record<SourceId, number>>;
}

export interface UsageSnapshot {
  profile: { name: string; handle: string; badge: string; avatar: AvatarChoice };
  /** Sources with data, in SOURCES order. */
  sources: SourceId[];
  days: SourceDay[];
  today: string;
  syncedAt: Date;
}

export interface ChartSourceUsage {
  source: SourceId;
  value: number;
}

export interface ChartDay {
  date: string;
  total: number;
  /** Left to right, in SOURCES order; one entry per chart lane, even at 0. */
  bySource: ChartSourceUsage[];
}

export interface UsageView {
  filter: UsageFilter;
  /** Sources the numbers and chart include. */
  shown: SourceId[];
  /** Chart lanes: the shown sources with usage in the chart window (all shown ones if none has any). */
  lanes: SourceId[];
  today: number;
  lifetime: number;
  currentStreak: number;
  longestStreak: number;
  peakDay: number;
  last7: number;
  chart: ChartDay[];
}

/** The `count` calendar days ending on `today`, oldest first. */
export function calendarDays(today: string, count: number): string[] {
  const end = fromIsoDate(today);
  return Array.from({ length: count }, (_, i) => isoDate(new Date(end.getFullYear(), end.getMonth(), end.getDate() - (count - 1 - i))));
}

/** The `count` calendar days ending on `today`, with 0 for days without usage. */
export function lastDays(days: DayUsage[], today: string, count: number): DayUsage[] {
  const byDate = new Map(days.map((d) => [d.date, d.tokens]));
  return calendarDays(today, count).map((date) => ({ date, tokens: byDate.get(date) ?? 0 }));
}

/** S key: ALL, then each source with data, then back to ALL. With one source there is nothing to cycle. */
export function nextFilter(current: UsageFilter, sources: SourceId[]): UsageFilter {
  if (sources.length < 2) return "all";
  const order: UsageFilter[] = ["all", ...sources];
  const i = order.indexOf(current);
  return order[(i + 1) % order.length];
}

/** A filter that still makes sense for these sources (a source can disappear on refresh). */
export function validFilter(filter: UsageFilter, sources: SourceId[]): UsageFilter {
  return filter === "all" || (sources.length > 1 && sources.includes(filter)) ? filter : "all";
}

/** Derives everything the Usage screen shows from a raw snapshot. */
export function summarize(s: UsageSnapshot, chartDays: number, requested: UsageFilter = "all"): UsageView {
  const filter = validFilter(requested, s.sources);
  const shown = filter === "all" ? s.sources : [filter];
  const total = (d: SourceDay) => shown.reduce((n, src) => n + (d.tokens[src] ?? 0), 0);
  const upToToday = s.days.filter((d) => d.date <= s.today).sort((a, b) => a.date.localeCompare(b.date));
  const flat: DayUsage[] = upToToday.map((d) => ({ date: d.date, tokens: total(d) }));
  const sum = (ds: DayUsage[]) => ds.reduce((n, d) => n + d.tokens, 0);
  const byDate = new Map(upToToday.map((d) => [d.date, d]));
  const window = calendarDays(s.today, chartDays);
  // A tool idle for the whole window gets no lane, so the others are not padded with empty slots.
  const active = shown.filter((source) => window.some((date) => (byDate.get(date)?.tokens[source] ?? 0) > 0));
  const lanes = active.length > 0 ? active : shown;
  return {
    filter,
    shown,
    lanes,
    today: flat.find((d) => d.date === s.today)?.tokens ?? 0,
    lifetime: sum(flat),
    currentStreak: currentStreak(flat, s.today),
    longestStreak: longestStreak(flat),
    peakDay: Math.max(0, ...flat.map((d) => d.tokens)),
    last7: sum(lastDays(flat, s.today, 7)),
    chart: window.map((date) => {
      const day = byDate.get(date);
      const bySource = lanes.map((source) => ({ source, value: day?.tokens[source] ?? 0 }));
      return { date, total: bySource.reduce((n, x) => n + x.value, 0), bySource };
    }),
  };
}
