// Open-Meteo forecast: request URL and response parsing. Pure, no engine or
// network; the provider in `src/data/weather.ts` does the fetch.
// Data by Open-Meteo.com, CC BY 4.0 (attribution shown on the Overview).
import type { Condition, TempUnit, WeatherDay, WeatherSnapshot } from "./weather";

export const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com";

/** Always requests °C: the model stores Celsius and converts for display. */
export function forecastUrl(latitude: number, longitude: number, days: number): string {
  const q = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,apparent_temperature,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: String(days),
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

/** WMO weather interpretation code (as used by Open-Meteo) to a condition. */
export function wmoCondition(code: number): Condition {
  if (code === 0 || code === 1) return "clear"; // clear, mainly clear
  if (code === 2) return "partly-cloudy";
  if (code === 3 || code === 45 || code === 48) return "cloudy"; // overcast, fog, rime fog
  if (code >= 51 && code <= 67) return "rain"; // drizzle, freezing drizzle, rain, freezing rain
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow"; // snow, grains, snow showers
  if (code >= 80 && code <= 82) return "rain"; // rain showers
  if (code >= 95 && code <= 99) return "storm"; // thunderstorm, with hail
  return "cloudy";
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Turns a forecast response into a snapshot; throws if the shape is wrong. */
export function parseForecast(json: unknown, label: string, unit: TempUnit, now: Date): WeatherSnapshot {
  const r = json as {
    current?: { temperature_2m?: unknown; apparent_temperature?: unknown; weather_code?: unknown };
    daily?: { time?: unknown[]; weather_code?: unknown[]; temperature_2m_max?: unknown[]; temperature_2m_min?: unknown[] };
  };
  const c = r?.current;
  const d = r?.daily;
  if (!c || !isNum(c.temperature_2m) || !isNum(c.apparent_temperature) || !isNum(c.weather_code)) throw new Error("Open-Meteo: missing current conditions");
  if (!d || !Array.isArray(d.time)) throw new Error("Open-Meteo: missing daily forecast");

  const forecast: WeatherDay[] = [];
  d.time.forEach((date, i) => {
    const code = d.weather_code?.[i];
    const high = d.temperature_2m_max?.[i];
    const low = d.temperature_2m_min?.[i];
    if (typeof date === "string" && isNum(code) && isNum(high) && isNum(low)) forecast.push({ date, condition: wmoCondition(code), high, low });
  });
  if (forecast.length === 0) throw new Error("Open-Meteo: empty daily forecast");

  return {
    location: label,
    unit,
    current: { temp: c.temperature_2m, feelsLike: c.apparent_temperature, condition: wmoCondition(c.weather_code) },
    today: { high: forecast[0].high, low: forecast[0].low },
    forecast,
    attribution: OPEN_METEO_ATTRIBUTION,
    syncedAt: now,
  };
}
