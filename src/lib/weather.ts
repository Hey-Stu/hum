// Weather model and display logic. Temperatures are stored in °C; `unit`
// only affects display. Pure, no engine imports.

export type Condition = "clear" | "partly-cloudy" | "cloudy" | "rain" | "snow" | "storm";
export type TempUnit = "C" | "F";

export interface WeatherDay {
  /** Local date, "YYYY-MM-DD". */
  date: string;
  condition: Condition;
  high: number;
  low: number;
}

export interface WeatherSnapshot {
  location: string;
  unit: TempUnit;
  current: { temp: number; feelsLike: number; condition: Condition };
  today: { high: number; low: number };
  /** Next days, starting with today. */
  forecast: WeatherDay[];
  /** Data source credit shown on screen, when the source requires one. */
  attribution?: string;
  syncedAt: Date;
}

export const CONDITION_LABELS: Record<Condition, string> = {
  clear: "CLEAR",
  "partly-cloudy": "PARTLY CLOUDY",
  cloudy: "CLOUDY",
  rain: "RAIN",
  snow: "SNOW",
  storm: "THUNDERSTORM",
};

export function convertTemp(celsius: number, unit: TempUnit): number {
  return unit === "C" ? celsius : (celsius * 9) / 5 + 32;
}

/** 14.4 -> "14°" (rounded, in the display unit). Avoids "-0°". */
export function formatTemp(celsius: number, unit: TempUnit): string {
  const v = Math.round(convertTemp(celsius, unit));
  return `${Object.is(v, -0) ? 0 : v}°`;
}

export interface RangeBar {
  /** Fraction of the track before the bar starts (0..1). */
  start: number;
  /** Fraction of the track the bar covers (0..1). */
  length: number;
}

/**
 * Places each day's low..high on one shared scale spanning the coldest low
 * to the warmest high of the whole forecast, so bars are comparable.
 */
export function forecastRanges(days: Pick<WeatherDay, "high" | "low">[]): RangeBar[] {
  if (days.length === 0) return [];
  const min = Math.min(...days.map((d) => Math.min(d.low, d.high)));
  const max = Math.max(...days.map((d) => Math.max(d.low, d.high)));
  const span = max - min;
  return days.map((d) => {
    const lo = Math.min(d.low, d.high);
    const hi = Math.max(d.low, d.high);
    if (span === 0) return { start: 0, length: 1 };
    return { start: (lo - min) / span, length: (hi - lo) / span };
  });
}
