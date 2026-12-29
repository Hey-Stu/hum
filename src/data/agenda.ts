// Real AgendaProvider: an .ics feed URL from config. The URL usually holds a
// private token, so only its host is ever logged.
import { eventsFromIcs } from "../lib/ics";
import { log } from "../log";
import { readConfig } from "./config";
import { unavailable, type AgendaProvider } from "./providers";

export interface IcsOptions {
  configDir: string;
  /** Days after today to load (covers "upcoming" and the empty state's next event). */
  lookaheadDays?: number;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** webcal:// is https:// in disguise. */
export const normalizeIcsUrl = (url: string) => url.replace(/^webcals?:\/\//i, "https://");

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "(invalid url)";
  }
};

export function createIcsProvider(opts: IcsOptions): AgendaProvider {
  const doFetch = opts.fetch ?? fetch;
  return {
    async load(now) {
      const { agenda } = await readConfig(opts.configDir);
      if (!agenda) return unavailable("NO CALENDAR SET", ["Add your calendar feed in Settings."], now);
      const url = normalizeIcsUrl(agenda.icsUrl);
      const host = hostOf(url);
      let res: Response;
      try {
        res = await doFetch(url, { signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000) });
      } catch (err) {
        // fetch errors can echo the URL; report the host only.
        throw new Error(`calendar fetch failed (${host}): ${(err as Error).name}`);
      }
      if (!res.ok) throw new Error(`calendar HTTP ${res.status} (${host})`);
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1 + (opts.lookaheadDays ?? 30));
      const events = eventsFromIcs(await res.text(), from, to);
      log("agenda", { host, events: events.length });
      return { events, syncedAt: now };
    },
  };
}
