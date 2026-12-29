import { describe, expect, it } from "vitest";
import { formatClock, formatCompact, formatHeaderDate } from "../src/lib/format";

describe("formatCompact", () => {
  it("formats like the reference display", () => {
    expect(formatCompact(9_312_000)).toBe("9.3M");
    expect(formatCompact(46_400_000_000)).toBe("46.4B");
    expect(formatCompact(1_400_000_000)).toBe("1.4B");
  });
  it("leaves small numbers alone and handles thousands", () => {
    expect(formatCompact(0)).toBe("0");
    expect(formatCompact(999)).toBe("999");
    expect(formatCompact(1_000)).toBe("1.0K");
    expect(formatCompact(12_345)).toBe("12.3K");
  });
  it("promotes to the next unit when rounding reaches 1000", () => {
    expect(formatCompact(999_950)).toBe("1.0M");
    expect(formatCompact(999_949)).toBe("999.9K");
  });
  it("handles negatives and non-finite input", () => {
    expect(formatCompact(-2_500_000)).toBe("-2.5M");
    expect(formatCompact(Number.NaN)).toBe("—");
  });
});

describe("dates", () => {
  it("formats the header date and clock", () => {
    const d = new Date(2026, 10, 14, 15, 53);
    expect(formatHeaderDate(d)).toBe("SAT NOV 14");
    expect(formatClock(d)).toBe("3:53 PM");
    expect(formatClock(new Date(2026, 0, 1, 0, 5))).toBe("12:05 AM");
    expect(formatClock(new Date(2026, 0, 1, 13, 4, 7), true)).toBe("1:04:07 PM");
  });
});
