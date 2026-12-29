export interface DayUsage {
  /** Local calendar date, "YYYY-MM-DD". */
  date: string;
  tokens: number;
}

const DAY_MS = 86_400_000;
const dayIndex = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** Sorted, de-duplicated active days (tokens > 0) as day numbers. */
function activeDays(days: DayUsage[]): number[] {
  return [...new Set(days.filter((d) => d.tokens > 0).map((d) => dayIndex(d.date)))].sort((a, b) => a - b);
}

/** Longest run of consecutive calendar days with usage. */
export function longestStreak(days: DayUsage[]): number {
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of activeDays(days)) {
    run = prev !== null && day === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/**
 * Consecutive active days ending today. If today has no usage yet the streak
 * is still alive and counts back from yesterday.
 */
export function currentStreak(days: DayUsage[], today: string): number {
  const active = new Set(activeDays(days));
  let cursor = dayIndex(today);
  if (!active.has(cursor)) cursor -= 1;
  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor--;
  }
  return streak;
}
