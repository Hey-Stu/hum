import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const FIXTURES = path.join(__dirname, "fixtures");
export const fixture = (name: string) => fs.readFileSync(path.join(FIXTURES, name), "utf8");

/** A fresh empty folder for config/history writes. */
export const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "hum-test-"));

/** A fetch stand-in that records URLs and serves one response. */
export function fakeFetch(body: string, status = 200) {
  const urls: string[] = [];
  const fn = (async (input: string | URL | Request) => {
    urls.push(String(input));
    return new Response(body, { status });
  }) as typeof fetch;
  return { fetch: fn, urls };
}
