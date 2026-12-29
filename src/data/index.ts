// The providers the app runs with. Real sources by default; HUM_DATA=mock
// serves the deterministic mocks (used by `pnpm frame`).
import { createIcsProvider } from "./agenda";
import { claudeProjectDirs, codexSessionDirs, configDir, historyFile } from "./config";
import { mockProviders } from "./mock";
import type { Providers } from "./providers";
import { createAgentUsageProvider } from "./usage";
import { createOpenMeteoProvider } from "./weather";

export function createProviders(env: NodeJS.ProcessEnv = process.env): Providers {
  if (env.HUM_DATA === "mock") return mockProviders;
  const dir = configDir(env);
  return {
    usage: createAgentUsageProvider({
      dirs: { claude: claudeProjectDirs(env), codex: codexSessionDirs(env) },
      configDir: dir,
      historyFile: historyFile(dir),
    }),
    weather: createOpenMeteoProvider({ configDir: dir }),
    agenda: createIcsProvider({ configDir: dir }),
  };
}
