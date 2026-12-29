// Tests run on fixtures only. Point every default location at an empty temp
// folder, so a forgotten path can never reach the real ~/.claude logs or
// ~/.config/hum, and block the network.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { vi } from "vitest";

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "hum-test-home-"));
process.env.HOME = sandbox;
process.env.XDG_CONFIG_HOME = path.join(sandbox, ".config");
process.env.CLAUDE_CONFIG_DIR = path.join(sandbox, ".claude");
process.env.CODEX_HOME = path.join(sandbox, ".codex");
process.env.HUM_CONFIG_DIR = path.join(sandbox, ".config", "hum");
delete process.env.HUM_DATA;

vi.stubGlobal("fetch", () => Promise.reject(new Error("network disabled in tests; inject a fake fetch")));
