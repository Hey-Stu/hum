// Daily usage history, per source. Agent tools delete old session logs
// (Claude Code after ~30 days), so daily totals are kept in a history file
// and merged with what the logs still show. Pure; reading and writing the
// file lives in `src/data/usage/`.
import { isSourceId, SOURCES, type SourceDay, type SourceId } from "./usage";

export interface History {
  version: 2;
  /** "YYYY-MM-DD" -> tokens per source. */
  days: Record<string, Partial<Record<SourceId, number>>>;
}

export const emptyHistory = (): History => ({ version: 2, days: {} });

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validTokens = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/**
 * Validates parsed JSON; returns null if it isn't a history file. Version 1
 * (Claude only: date -> tokens) is upgraded to version 2.
 */
export function parseHistory(raw: unknown): History | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as { version?: unknown; days?: unknown };
  if ((r.version !== 1 && r.version !== 2) || typeof r.days !== "object" || r.days === null) return null;
  const days: History["days"] = {};
  for (const [date, value] of Object.entries(r.days as Record<string, unknown>)) {
    if (!DATE.test(date)) continue;
    if (r.version === 1) {
      if (validTokens(value)) days[date] = { claude: value };
      continue;
    }
    if (typeof value !== "object" || value === null) continue;
    const entry: Partial<Record<SourceId, number>> = {};
    for (const [src, tokens] of Object.entries(value)) if (isSourceId(src) && validTokens(tokens)) entry[src] = tokens;
    if (Object.keys(entry).length > 0) days[date] = entry;
  }
  return { version: 2, days };
}

/**
 * Merges one source's log totals into the history, keeping the larger value
 * per day: a day's log total only shrinks when old session files are deleted.
 */
export function mergeHistory(history: History, source: SourceId, fromLogs: { date: string; tokens: number }[]): { history: History; changed: boolean } {
  const days = { ...history.days };
  let changed = false;
  for (const { date, tokens } of fromLogs) {
    if (tokens > (days[date]?.[source] ?? 0)) {
      days[date] = { ...days[date], [source]: tokens };
      changed = true;
    }
  }
  return { history: { version: 2, days }, changed };
}

export function historyDays(history: History): SourceDay[] {
  return Object.entries(history.days)
    .map(([date, tokens]) => ({ date, tokens }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Sources with any usage in the history, in SOURCES order. */
export function historySources(history: History): SourceId[] {
  const seen = new Set<SourceId>();
  for (const day of Object.values(history.days)) for (const [src, n] of Object.entries(day)) if (n > 0) seen.add(src as SourceId);
  return SOURCES.filter((s) => seen.has(s));
}
