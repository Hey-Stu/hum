import fs from "node:fs";
import path from "node:path";

/** Project root (dist/ and src/ both sit one level below it). */
export const ROOT = path.resolve(__dirname, "..");
export const LOG_FILE = path.join(ROOT, "debug.log");

/** Appends a line to debug.log. Never writes to the screen. */
export function log(...parts: unknown[]): void {
  const text = parts.map((p) => (typeof p === "string" ? p : JSON.stringify(p))).join(" ");
  try {
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${text}\n`);
  } catch {
    // Logging must never crash the app.
  }
}
