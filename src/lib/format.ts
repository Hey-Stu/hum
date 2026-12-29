const UNITS = ["", "K", "M", "B", "T"] as const;

/** Formats a count compactly with one decimal: 9_312_000 -> "9.3M", 46_400_000_000 -> "46.4B". */
export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  let value = Math.abs(n);
  if (value < 1000) return sign + String(Math.round(value));
  let i = 0;
  while (value >= 1000 && i < UNITS.length - 1) {
    value /= 1000;
    i++;
  }
  // Rounding can push 999.95K up to "1000.0K"; promote to the next unit.
  if (Number(value.toFixed(1)) >= 1000 && i < UNITS.length - 1) {
    value /= 1000;
    i++;
  }
  return `${sign}${value.toFixed(1)}${UNITS[i]}`;
}

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const DAYS_LONG = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "MON NOV 16" */
export function formatHeaderDate(d: Date): string {
  return `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "9:05 AM", or "9:05:07 AM" with seconds. */
export function formatClock(d: Date, seconds = false): string {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = seconds ? `:${String(d.getSeconds()).padStart(2, "0")}` : "";
  return `${h % 12 === 0 ? 12 : h % 12}:${m}${s} ${h < 12 ? "AM" : "PM"}`;
}

/** "MONDAY, NOV 16" */
export function formatLongDate(d: Date): string {
  return `${DAYS_LONG[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "TUE" */
export function formatWeekday(d: Date): string {
  return DAYS[d.getDay()];
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as "YYYY-MM-DD". */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Parses "YYYY-MM-DD" as local midnight. */
export function fromIsoDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}
