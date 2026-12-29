// Data provider interfaces. Views only see these; real sources and mocks
// both implement them (wired up in `src/data/index.ts`).
import type { AgendaSnapshot } from "../lib/agenda";
import type { UsageSnapshot } from "../lib/usage";
import type { WeatherSnapshot } from "../lib/weather";

/** A view has nothing to show: not configured, no data yet, or a failed load. */
export interface Unavailable {
  kind: "unavailable";
  title: string;
  /** One or more short lines, each centred on its own. */
  hint: string[];
  syncedAt: Date;
}

export type Loaded<T> = T | Unavailable;

export const unavailable = (title: string, hint: string[], syncedAt: Date): Unavailable => ({ kind: "unavailable", title, hint, syncedAt });

export function isUnavailable(x: unknown): x is Unavailable {
  return typeof x === "object" && x !== null && (x as { kind?: unknown }).kind === "unavailable";
}

export interface Provider<T> {
  /** Loads a fresh snapshot. `now` is passed in so results are testable. */
  load(now: Date): Promise<Loaded<T>>;
}

export type UsageProvider = Provider<UsageSnapshot>;
export type WeatherProvider = Provider<WeatherSnapshot>;
export type AgendaProvider = Provider<AgendaSnapshot>;

export interface Providers {
  usage: UsageProvider;
  weather: WeatherProvider;
  agenda: AgendaProvider;
}
