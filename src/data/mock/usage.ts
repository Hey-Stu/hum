// Mock usage data, served through the UsageProvider interface (HUM_DATA=mock). Values are deterministic per day, and each refresh nudges
// today's count upward so `R` visibly re-reads the data.
import type { UsageProvider } from "../providers";
import { isoDate } from "../../lib/format";
import { DEFAULT_AVATAR, isAvatarChoice } from "../../lib/pets";
import type { SourceDay, UsageSnapshot } from "../../lib/usage";

// Neutral placeholder; the real profile comes from the config file.
// HUM_AVATAR picks the pet (used by `pnpm frame`).
export const profile = {
  name: "Your Name", handle: "@handle", badge: "PRO",
  avatar: isAvatarChoice(process.env.HUM_AVATAR) ? process.env.HUM_AVATAR : DEFAULT_AVATAR,
};

const HISTORY_DAYS = 120;
/** Days before today with no usage; ends the streak at exactly 90 days. */
const GAP_DAYS_AGO = [90];


// Small deterministic hash so the same day always gets the same value.
function noise(seed: number): number {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 0xffffffff;
}

let refreshes = 0;

export function loadUsage(now: Date = new Date()): UsageSnapshot {
  const days: SourceDay[] = [];
  for (let ago = HISTORY_DAYS - 1; ago >= 0; ago--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago);
    const date = isoDate(d);
    const dayNo = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
    // Usage ramps up over the last two weeks, like the reference.
    const trend = 0.55 + 0.7 * Math.min(1, (HISTORY_DAYS - ago) / HISTORY_DAYS + (ago < 7 ? 0.2 : 0));
    let tokens = Math.round((0.1e9 + noise(dayNo) * 0.95e9) * trend);
    if (GAP_DAYS_AGO.includes(ago)) tokens = 0;
    if (ago === 0) tokens = Math.round(9_100_000 + refreshes * 85_000 + noise(dayNo) * 400_000);
    // Include missing Codex days and one very uneven pair to exercise the chart.
    const codex = ago === 2 ? Math.round(tokens / 1000)
      : tokens === 0 || noise(dayNo + 11) < 0.35 ? 0
      : Math.round(tokens * (0.15 + noise(dayNo + 5) * 0.35));
    days.push({ date, tokens: { claude: tokens, codex } });
  }
  refreshes++;
  return { profile, sources: ["claude", "codex"], days, today: isoDate(now), syncedAt: now };
}

export const mockUsageProvider: UsageProvider = {
  load: async (now) => loadUsage(now),
};
