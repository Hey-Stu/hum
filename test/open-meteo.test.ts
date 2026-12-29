import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { forecastUrl, OPEN_METEO_ATTRIBUTION, parseForecast, wmoCondition } from "../src/lib/openMeteo";
import { createOpenMeteoProvider } from "../src/data/weather";
import { parseConfig } from "../src/data/config";
import { isUnavailable } from "../src/data/providers";
import type { WeatherSnapshot } from "../src/lib/weather";
import { fakeFetch, fixture, tempDir } from "./helpers";

const now = new Date("2026-11-16T12:00:00Z");

describe("WMO codes", () => {
  it.each([
    [0, "clear"], [1, "clear"], [2, "partly-cloudy"], [3, "cloudy"], [45, "cloudy"], [48, "cloudy"],
    [51, "rain"], [57, "rain"], [61, "rain"], [66, "rain"], [67, "rain"], [80, "rain"], [82, "rain"],
    [71, "snow"], [77, "snow"], [85, "snow"], [86, "snow"], [95, "storm"], [99, "storm"],
  ])("%i is %s", (code, condition) => expect(wmoCondition(code)).toBe(condition));
});

describe("forecast parsing", () => {
  it("maps the response", () => {
    const s = parseForecast(JSON.parse(fixture("open-meteo.json")), "San Francisco", "C", now);
    expect(s.current).toEqual({ temp: 3.4, feelsLike: -0.6, condition: "rain" });
    expect(s.today).toEqual({ high: 5.1, low: 1.2 });
    expect(s.forecast.map((d) => d.condition)).toEqual(["rain", "cloudy", "clear", "snow", "storm"]);
    expect(s.attribution).toBe(OPEN_METEO_ATTRIBUTION);
  });

  it("rejects a response without data", () => {
    expect(() => parseForecast({ error: true, reason: "bad" }, "x", "C", now)).toThrow();
  });

  it("always asks for Celsius", () => {
    const url = forecastUrl(37.77, -122.42, 5);
    expect(url).toContain("api.open-meteo.com/v1/forecast");
    expect(url).not.toContain("temperature_unit");
    expect(url).toContain("forecast_days=5");
  });
});

describe("weather config", () => {
  it("needs a valid latitude and longitude", () => {
    expect(parseConfig({ weather: { latitude: 37.77, longitude: -122.42, label: "San Francisco", unit: "F" } }).weather).toEqual({ latitude: 37.77, longitude: -122.42, label: "San Francisco", unit: "F" });
    expect(parseConfig({ weather: { latitude: "37.77", longitude: -122.42 } }).weather).toBeUndefined();
    expect(parseConfig({ weather: { latitude: 200, longitude: 10 } }).weather).toBeUndefined();
  });
});

describe("Open-Meteo provider", () => {
  const configured = () => {
    const dir = tempDir();
    fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ weather: { latitude: 37.77, longitude: -122.42, label: "San Francisco" } }));
    return dir;
  };

  it("loads the configured location", async () => {
    const f = fakeFetch(fixture("open-meteo.json"));
    const s = (await createOpenMeteoProvider({ configDir: configured(), fetch: f.fetch }).load(now)) as WeatherSnapshot;
    expect(s.location).toBe("San Francisco");
    expect(s.unit).toBe("C");
    expect(f.urls[0]).toContain("latitude=37.77");
  });

  it("is an empty state without a location", async () => {
    const f = fakeFetch("{}");
    const s = await createOpenMeteoProvider({ configDir: tempDir(), fetch: f.fetch }).load(now);
    expect(isUnavailable(s) && s.title).toBe("NO LOCATION SET");
    expect(f.urls).toHaveLength(0);
  });

  it("fails on HTTP errors", async () => {
    await expect(createOpenMeteoProvider({ configDir: configured(), fetch: fakeFetch("", 503).fetch }).load(now)).rejects.toThrow("503");
  });
});
