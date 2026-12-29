import { normalizeIcsUrl } from "./agenda";
import { configDir, readConfig, saveConfig, type HumConfig, type SettingsPatch, type WeatherConfig } from "./config";
import { createMockSettings } from "./mock/settings";

export type Location = Omit<WeatherConfig, "unit">;

export function validCalendarUrl(value: string): boolean {
  try {
    const url = new URL(normalizeIcsUrl(value));
    return (url.protocol === "https:" || url.protocol === "http:") && !!url.hostname;
  } catch {
    return false;
  }
}

export async function searchLocations(query: string, signal: AbortSignal, doFetch = fetch): Promise<Location[]> {
  const name = query.trim();
  if (name.length < 2) return [];

  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({ name, count: "4" }).toString();
  const response = await doFetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) });
  if (!response.ok) throw new Error(`Geocoding HTTP ${response.status}`);
  const body = await response.json() as { results?: unknown[] } | null;
  if (!Array.isArray(body?.results)) return [];

  return body.results.flatMap((result) => {
    if (!result || typeof result !== "object") return [];
    const { name, latitude, longitude, admin1, country } = result as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() ||
      typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return [];
    const label = [...new Set([name, admin1, country]
      .filter((part): part is string => typeof part === "string" && !!part.trim())
      .map((part) => part.trim()))].join(", ");
    return [{ label, latitude, longitude }];
  });
}

export interface Settings {
  load(): Promise<HumConfig>;
  save(patch: SettingsPatch): Promise<void>;
  search(query: string, signal: AbortSignal): Promise<Location[]>;
}

export function createSettings(env: NodeJS.ProcessEnv = process.env): Settings {
  if (env.HUM_DATA === "mock") return createMockSettings();
  const dir = configDir(env);
  return { load: () => readConfig(dir), save: (patch) => saveConfig(dir, patch), search: searchLocations };
}
