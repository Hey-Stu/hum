import { describe, expect, it } from "vitest";
import { VIEWS, navigate, viewForKey, viewIndex } from "../src/lib/nav";

describe("navigation", () => {
  it("maps 1/2 to the two views in tab order", () => {
    expect(viewForKey("1")).toBe("usage");
    expect(viewForKey("2")).toBe("agenda");
    expect(VIEWS.map(viewIndex)).toEqual([0, 1]);
  });

  it("ignores keys that don't select a view", () => {
    for (const key of ["0", "3", "4", "9", "r", "t", "q", "enter", "12", ""]) {
      expect(viewForKey(key)).toBeNull();
      expect(navigate("agenda", key)).toBe("agenda");
    }
  });

  it("switches from any view to any view, and re-selecting is a no-op", () => {
    expect(navigate("usage", "2")).toBe("agenda");
    expect(navigate("agenda", "1")).toBe("usage");
    expect(navigate("agenda", "2")).toBe("agenda");
  });
});
