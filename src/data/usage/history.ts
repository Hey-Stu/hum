// history.json on disk: read (tolerating a missing or broken file) and an
// atomic write (temp file + rename) so a crash can't leave half a file.
import fs from "node:fs/promises";
import path from "node:path";
import { emptyHistory, parseHistory, type History } from "../../lib/history";
import { log } from "../../log";

export async function readHistory(file: string): Promise<History> {
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return emptyHistory();
    throw err;
  }
  let parsed: History | null = null;
  try {
    parsed = parseHistory(JSON.parse(text));
  } catch {
    // fall through
  }
  if (parsed) return parsed;
  // Never overwrite a file we can't read: move it aside and start fresh.
  const aside = `${file}.corrupt-${Date.now()}`;
  await fs.rename(file, aside);
  log("history unreadable, moved to", aside);
  return emptyHistory();
}

export async function writeHistory(file: string, history: History): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(history, null, 1) + "\n");
  await fs.rename(tmp, file);
}
