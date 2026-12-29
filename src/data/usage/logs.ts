// Reads an agent tool's session logs (every `*.jsonl` below its folders,
// e.g. Claude's `<session>/subagents/*.jsonl`). Async so the render loop never stalls;
// parsed records are cached per file by mtime and size, so a refresh only
// re-reads files that changed. Dedup runs over the union of all files,
// because resumed sessions replay earlier messages into new files.
import fs from "node:fs/promises";
import path from "node:path";
import { dedupe, type UsageRecord } from "../../lib/claudeUsage";

interface CacheEntry {
  mtimeMs: number;
  size: number;
  records: UsageRecord[];
}

export interface LogScan {
  /** True if at least one log folder exists. */
  found: boolean;
  files: number;
  /** Deduplicated records across every file. */
  records: UsageRecord[];
}

async function listLogs(dir: string): Promise<string[] | null> {
  try {
    const entries = await fs.readdir(dir, { recursive: true, withFileTypes: true });
    return entries.filter((e) => e.isFile() && e.name.endsWith(".jsonl")).map((e) => path.join(e.parentPath, e.name));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT" || (err as NodeJS.ErrnoException).code === "ENOTDIR") return null;
    throw err;
  }
}

const BATCH = 16;

export class LogReader {
  private cache = new Map<string, CacheEntry>();

  constructor(
    private readonly dirs: string[],
    private readonly parse: (text: string) => UsageRecord[],
  ) {}

  async scan(): Promise<LogScan> {
    const lists = await Promise.all(this.dirs.map(listLogs));
    const found = lists.some((l) => l !== null);
    const files = [...new Set(lists.flatMap((l) => l ?? []))];
    const live = new Set(files);
    for (const f of this.cache.keys()) if (!live.has(f)) this.cache.delete(f);

    for (let i = 0; i < files.length; i += BATCH) {
      await Promise.all(files.slice(i, i + BATCH).map((f) => this.readFile(f)));
    }
    const all = files.flatMap((f) => this.cache.get(f)?.records ?? []);
    return { found, files: files.length, records: dedupe(all) };
  }

  private async readFile(file: string): Promise<void> {
    try {
      const st = await fs.stat(file);
      const hit = this.cache.get(file);
      if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return;
      const text = await fs.readFile(file, "utf8");
      this.cache.set(file, { mtimeMs: st.mtimeMs, size: st.size, records: this.parse(text) });
    } catch {
      // Deleted or unreadable mid-scan: skip it this time.
      this.cache.delete(file);
    }
  }
}
