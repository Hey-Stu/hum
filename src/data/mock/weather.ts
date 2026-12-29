// Mock weather, served through WeatherProvider. Deterministic per day.
import type { WeatherProvider } from "../providers";
import { isoDate } from "../../lib/format";
import type { Condition, WeatherDay, WeatherSnapshot } from "../../lib/weather";

const LOCATION = "San Francisco, CA";
const UNIT = "C" as const;
const CONDITIONS: Condition[] = ["clear", "partly-cloudy", "cloudy", "rain", "partly-cloudy", "clear", "storm", "cloudy"];

function noise(seed: number): number {
  let x = Math.imul(seed ^ 0x2545f491, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca77);
  x ^= x >>> 13;
  return (x >>> 0) / 0xffffffff;
}

export function loadWeather(now: Date): WeatherSnapshot {
  const forecast: WeatherDay[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const seed = Math.floor(d.getTime() / 86_400_000);
    const low = Math.round(7 + noise(seed) * 5);
    const high = low + Math.round(4 + noise(seed + 7) * 6);
    forecast.push({ date: isoDate(d), condition: CONDITIONS[Math.floor(noise(seed + 3) * CONDITIONS.length)], high, low });
  }
  const today = forecast[0];
  // Warmest mid-afternoon, coolest before dawn.
  const hour = now.getHours() + now.getMinutes() / 60;
  const warmth = (1 - Math.cos(((hour - 4) / 24) * 2 * Math.PI)) / 2;
  const temp = Math.round((today.low + (today.high - today.low) * warmth) * 10) / 10;
  return {
    location: LOCATION,
    unit: UNIT,
    current: { temp, feelsLike: temp - 2, condition: today.condition },
    today: { high: today.high, low: today.low },
    forecast,
    syncedAt: now,
  };
}

export const mockWeatherProvider: WeatherProvider = {
  load: async (now) => loadWeather(now),
};
