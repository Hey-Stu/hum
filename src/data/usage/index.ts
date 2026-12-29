// Real UsageProvider: every agent tool's session logs (Claude Code, Codex),
// merged per source into history.json. Lifetime, peak and streaks come from
// the full history, not just the logs that still exist.
import { dailyTotals, parseLog, type UsageRecord } from "../../lib/claudeUsage";
import { parseCodexLog } from "../../lib/codexUsage";
import { isoDate } from "../../lib/format";
import { DEFAULT_AVATAR } from "../../lib/pets";
import { historyDays, historySources, mergeHistory } from "../../lib/history";
import { SOURCES, type SourceId, type UsageSnapshot } from "../../lib/usage";
import { log } from "../../log";
import { readConfig, type Profile } from "../config";
import { unavailable, type Loaded, type UsageProvider } from "../providers";
import { readHistory, writeHistory } from "./history";
import { LogReader } from "./logs";

const PARSERS: Record<SourceId, (text: string) => UsageRecord[]> = { claude: parseLog, codex: parseCodexLog };

export interface AgentUsageOptions {
  /** Log folders per source; a source without an entry is not read. */
  dirs: Partial<Record<SourceId, string[]>>;
  configDir: string;
  historyFile: string;
}

export function defaultProfile(): Profile {
  return { name: "Your name", handle: "Set your profile in Settings", badge: "", avatar: DEFAULT_AVATAR };
}

const defined = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

export function createAgentUsageProvider(opts: AgentUsageOptions): UsageProvider {
  const readers = new Map(SOURCES.flatMap((s) => (opts.dirs[s] ? [[s, new LogReader(opts.dirs[s]!, PARSERS[s])] as const] : [])));

  async function loadOnce(now: Date): Promise<Loaded<UsageSnapshot>> {
    const config = await readConfig(opts.configDir);
    const enabled = SOURCES.filter((s) => readers.has(s) && (!config.usage?.sources || config.usage.sources.includes(s)));
    const [scans, stored] = await Promise.all([Promise.all(enabled.map((s) => readers.get(s)!.scan())), readHistory(opts.historyFile)]);

    let history = stored;
    let changed = false;
    enabled.forEach((source, i) => {
      const merged = mergeHistory(history, source, dailyTotals(scans[i].records));
      history = merged.history;
      changed ||= merged.changed;
    });
    if (changed) await writeHistory(opts.historyFile, history);
    const sources = historySources(history).filter((s) => enabled.includes(s));
    log("usage", { ...Object.fromEntries(enabled.map((s, i) => [s, { found: scans[i].found, files: scans[i].files, records: scans[i].records.length }])), sources, historyWritten: changed });

    if (sources.length === 0) {
      const anyFound = scans.some((s) => s.found);
      const hint = anyFound
        ? ["Usage shows up here after your first agent session."]
        : ["No Claude Code or Codex session logs found.", "Start a session, then press R."];
      return unavailable("NO AGENT SESSIONS YET", hint, now);
    }
    return {
      profile: { ...defaultProfile(), ...defined(config.profile ?? {}) },
      sources,
      days: historyDays(history).map((d) => ({ date: d.date, tokens: Object.fromEntries(sources.map((s) => [s, d.tokens[s] ?? 0])) })),
      today: isoDate(now),
      syncedAt: now,
    };
  }

  // One load at a time: overlapping refreshes would race on history.json.
  let inFlight: Promise<Loaded<UsageSnapshot>> | null = null;
  return {
    load(now) {
      inFlight ??= loadOnce(now).finally(() => (inFlight = null));
      return inFlight;
    },
  };
}
