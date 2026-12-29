import type { HumConfig } from "../config";
import type { Location, Settings } from "../settings";

const locations: Location[] = [
  { label: "San Francisco, California, United States", latitude: 37.7749, longitude: -122.4194 },
  { label: "Stockholm, Sweden", latitude: 59.3293, longitude: 18.0686 },
  { label: "Stockholm, Wisconsin, United States", latitude: 44.4852, longitude: -92.2627 },
];

export function createMockSettings(): Settings {
  let config: HumConfig = {};
  return {
    load: async () => config,
    save: async (patch) => { config = { ...config, ...patch }; },
    search: async (query) => locations.filter(({ label }) => label.toLowerCase().startsWith(query.trim().toLowerCase())),
  };
}
