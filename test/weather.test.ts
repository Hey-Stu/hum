import { describe, expect, it } from "vitest";
import { convertTemp, forecastRanges, formatTemp } from "../src/lib/weather";
import { loadWeather } from "../src/data/mock/weather";

describe("temperatures", () => {
  it("formats rounded degrees in the display unit", () => {
    expect(formatTemp(14.4, "C")).toBe("14°");
    expect(formatTemp(14.5, "C")).toBe("15°");
    expect(formatTemp(0, "F")).toBe("32°");
    expect(formatTemp(-0.3, "C")).toBe("0°"); // never "-0°"
    expect(convertTemp(100, "F")).toBe(212);
  });
});

describe("forecast range bars", () => {
  it("places every day on one shared scale", () => {
    const bars = forecastRanges([
      { low: 10, high: 20 },
      { low: 5, high: 15 },
      { low: 15, high: 25 },
    ]);
    expect(bars[0]).toEqual({ start: 0.25, length: 0.5 });
    expect(bars[1]).toEqual({ start: 0, length: 0.5 });
    expect(bars[2]).toEqual({ start: 0.5, length: 0.5 });
  });

  it("handles flat forecasts, swapped values and no data", () => {
    expect(forecastRanges([{ low: 10, high: 10 }])).toEqual([{ start: 0, length: 1 }]);
    expect(forecastRanges([{ low: 20, high: 10 }, { low: 10, high: 30 }])[0]).toEqual({ start: 0, length: 0.5 });
    expect(forecastRanges([])).toEqual([]);
  });
});

describe("mock weather", () => {
  it("gives 5 days starting today, with highs above lows and current temp in range", () => {
    const now = new Date(2026, 10, 16, 15, 0);
    const w = loadWeather(now);
    expect(w.forecast).toHaveLength(5);
    expect(w.forecast[0].date).toBe("2026-11-16");
    for (const d of w.forecast) expect(d.high).toBeGreaterThan(d.low);
    expect(w.current.temp).toBeGreaterThanOrEqual(w.today.low);
    expect(w.current.temp).toBeLessThanOrEqual(w.today.high);
  });
});
