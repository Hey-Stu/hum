// Real WeatherProvider: Open-Meteo forecast (no API key) for the location in config.
import { forecastUrl, parseForecast } from "../lib/openMeteo";
import { layout } from "../theme/tokens";
import { log } from "../log";
import { readConfig } from "./config";
import { unavailable, type WeatherProvider } from "./providers";

export interface OpenMeteoOptions {
  configDir: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export function createOpenMeteoProvider(opts: OpenMeteoOptions): WeatherProvider {
  const doFetch = opts.fetch ?? fetch;
  return {
    async load(now) {
      const { weather } = await readConfig(opts.configDir);
      if (!weather) {
        return unavailable("NO LOCATION SET", ["Choose a city in Settings."], now);
      }
      const res = await doFetch(forecastUrl(weather.latitude, weather.longitude, layout.forecastDays), {
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      });
      if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
      const snapshot = parseForecast(await res.json(), weather.label, weather.unit, now);
      log("weather", { days: snapshot.forecast.length });
      return snapshot;
    },
  };
}
