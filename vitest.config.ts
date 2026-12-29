import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Fixed zone so fixture timestamps land on predictable local dates.
    env: { TZ: "UTC" },
    setupFiles: ["test/setup.ts"],
  },
});
