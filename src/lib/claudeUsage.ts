// Claude Code session log parsing, modelled on ccusage. Pure, no engine or fs.
//
// Each assistant reply in a `.jsonl` log carries `message.usage`. Claude Code
// writes one line per content block and replays messages into resumed
// sessions, so the same reply appears many times; `message.id` + `requestId`
// identifies it. While a reply streams, earlier copies can carry a smaller
// `output_tokens`, so the largest copy wins (ccusage keeps the first).
import { isoDate } from "./format";
import type { DayUsage } from "./streak";

export interface UsageRecord {
  /** Dedup key, or null when the line lacks `message.id` or `requestId` (never deduped, like ccusage). */
  key: string | null;
  /** Epoch ms of the record's timestamp. */
  time: number;
  /** input + output + cache creation + cache read, matching ccusage's total. */
  tokens: number;
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** One log line to a usage record, or null for anything that isn't one. */
export function parseLogLine(line: string): UsageRecord | null {
  // Cheap filter: most lines are prompts, tool output and metadata.
  if (!line.includes('"usage"')) return null;
  let d: { timestamp?: unknown; requestId?: unknown; message?: { id?: unknown; usage?: Record<string, unknown> } };
  try {
    d = JSON.parse(line);
  } catch {
    return null;
  }
  const usage = d?.message?.usage;
  if (!usage || typeof usage !== "object" || typeof d.timestamp !== "string") return null;
  const time = Date.parse(d.timestamp);
  if (!Number.isFinite(time)) return null;
  const tokens = n(usage.input_tokens) + n(usage.output_tokens) + n(usage.cache_creation_input_tokens) + n(usage.cache_read_input_tokens);
  const id = d.message?.id;
  const req = d.requestId;
  const key = typeof id === "string" && id && typeof req === "string" && req ? `${id}:${req}` : null;
  return { key, time, tokens };
}

/** All usage records in one file's text. */
export function parseLog(text: string): UsageRecord[] {
  const out: UsageRecord[] = [];
  for (const line of text.split("\n")) {
    const r = parseLogLine(line);
    if (r) out.push(r);
  }
  return out;
}

/** Collapses duplicates (largest copy wins) across every file's records. */
export function dedupe(records: Iterable<UsageRecord>): UsageRecord[] {
  const byKey = new Map<string, UsageRecord>();
  const out: UsageRecord[] = [];
  for (const r of records) {
    if (r.key === null) {
      out.push(r);
      continue;
    }
    const prev = byKey.get(r.key);
    if (!prev || r.tokens > prev.tokens || (r.tokens === prev.tokens && r.time < prev.time)) byKey.set(r.key, r);
  }
  return [...out, ...byKey.values()];
}

/** Token totals per local calendar day, sorted by date. Records should be deduped first. */
export function dailyTotals(records: Iterable<UsageRecord>): DayUsage[] {
  const totals = new Map<string, number>();
  for (const r of records) {
    const date = isoDate(new Date(r.time));
    totals.set(date, (totals.get(date) ?? 0) + r.tokens);
  }
  return [...totals].map(([date, tokens]) => ({ date, tokens })).sort((a, b) => a.date.localeCompare(b.date));
}
