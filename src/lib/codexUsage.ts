// Codex CLI session log parsing. Pure, no engine or fs.
//
// Codex writes `<CODEX_HOME>/sessions/YYYY/MM/DD/rollout-*.jsonl`. Current
// versions log a `token_usage_record` per model response, keyed by
// `response_id`, with that response's `usage`. Older logs only have
// `event_msg` / `token_count` events carrying a running session total, so
// for those the growth of `total_token_usage.total_tokens` between events is
// counted (repeated events then add nothing).
//
// Tokens follow OpenAI's convention: `input_tokens` already includes cached
// input, so `total_tokens` (input + output, reasoning inside output) is the
// equivalent of Claude's input + output + cache creation + cache read.
import type { UsageRecord } from "./claudeUsage";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

function totalOf(u: unknown): number {
  if (!u || typeof u !== "object") return 0;
  const usage = u as Record<string, unknown>;
  return num(usage.total_tokens) || num(usage.input_tokens) + num(usage.output_tokens);
}

/** All usage records in one Codex session file's text. */
export function parseCodexLog(text: string): UsageRecord[] {
  const perResponse: UsageRecord[] = [];
  const fromTotals: UsageRecord[] = [];
  let lastTotal = 0;
  for (const line of text.split("\n")) {
    if (!line.includes('"token_usage_record"') && !line.includes('"token_count"')) continue;
    let d: { timestamp?: unknown; type?: unknown; payload?: Record<string, unknown> };
    try {
      d = JSON.parse(line);
    } catch {
      continue;
    }
    const time = typeof d.timestamp === "string" ? Date.parse(d.timestamp) : NaN;
    if (!Number.isFinite(time) || !d.payload) continue;
    const p = d.payload;
    if (d.type === "token_usage_record") {
      const tokens = totalOf(p.usage);
      const id = typeof p.response_id === "string" && p.response_id ? p.response_id : null;
      if (tokens > 0) perResponse.push({ key: id && `codex:${id}`, time, tokens });
    } else if (d.type === "event_msg" && p.type === "token_count") {
      const info = p.info as { total_token_usage?: unknown } | null | undefined;
      const total = totalOf(info?.total_token_usage);
      // A lower total means the counter restarted (e.g. history compacted): count from zero.
      const delta = total >= lastTotal ? total - lastTotal : total;
      if (total > 0) lastTotal = total;
      if (delta > 0) fromTotals.push({ key: null, time, tokens: delta });
    }
  }
  // Both kinds describe the same responses; never count a file twice.
  return perResponse.length > 0 ? perResponse : fromTotals;
}
