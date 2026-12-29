import fs from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { configFile, readConfig, saveConfig } from "../src/data/config";
import { searchLocations, validCalendarUrl } from "../src/data/settings";
import { fakeFetch, fixture, tempDir } from "./helpers";

describe("settings config", () => {
  it("creates private config and preserves other fields when updating a section", async () => {
    const dir = tempDir();
    await saveConfig(dir, { profile: { name: "Example" }, agenda: { icsUrl: "webcal://example.invalid/team.ics" } });
    const file = configFile(dir);
    expect((await fs.stat(file)).mode & 0o777).toBe(0o600);
    const saved = JSON.parse(await fs.readFile(file, "utf8"));
    await fs.writeFile(file, JSON.stringify({
      ...saved, profile: { ...saved.profile, futureField: true },
      usage: { sources: ["codex"] }, custom: { keep: true },
    }));

    const location = { label: "Springfield", latitude: 39.8, longitude: -89.65, unit: "F" } as const;
    await saveConfig(dir, { weather: location, agenda: undefined });
    expect(await readConfig(dir)).toMatchObject({
      profile: { name: "Example" }, weather: location, usage: { sources: ["codex"] },
    });
    expect(JSON.parse(await fs.readFile(file, "utf8"))).toEqual({
      profile: { name: "Example", futureField: true }, weather: location,
      usage: { sources: ["codex"] }, custom: { keep: true },
    });
  });

  it("saves and clears the pet with the profile", async () => {
    const dir = tempDir();
    await saveConfig(dir, { profile: { name: "Example", avatar: "none" } });
    expect((await readConfig(dir)).profile).toMatchObject({ name: "Example", avatar: "none" });
    await saveConfig(dir, { profile: { name: "Example" } });
    expect(JSON.parse(await fs.readFile(configFile(dir), "utf8")).profile).toEqual({ name: "Example" });
  });

  it("leaves an unreadable config intact", async () => {
    const dir = tempDir();
    const file = configFile(dir);
    await fs.writeFile(file, "{");
    await expect(saveConfig(dir, { profile: { name: "Example" } })).rejects.toThrow("not valid JSON");
    expect(await fs.readFile(file, "utf8")).toBe("{");
  });

  it("accepts calendar subscriptions and rejects unsupported protocols", () => {
    expect(validCalendarUrl("webcal://example.invalid/feed.ics")).toBe(true);
    expect(validCalendarUrl("https://example.invalid/feed")).toBe(true);
    expect(validCalendarUrl("file:///calendar.ics")).toBe(false);
    expect(validCalendarUrl("calendar")).toBe(false);
  });
});

describe("city search", () => {
  it("sends the search term and returns distinct location labels and coordinates", async () => {
    const stub = fakeFetch(fixture("geocoding.json"));
    const signal = new AbortController().signal;
    await expect(searchLocations(" Springfield ", signal, stub.fetch)).resolves.toEqual([
      { label: "Springfield, Illinois, United States", latitude: 39.8, longitude: -89.65 },
      { label: "Springfield, Missouri, United States", latitude: 37.21, longitude: -93.29 },
    ]);
    expect(new URL(stub.urls[0]).searchParams.get("name")).toBe("Springfield");
  });
});
