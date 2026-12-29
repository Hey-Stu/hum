import { describe, expect, it } from "vitest";
import { gray, terminal, textHierarchy } from "../src/theme/geist";
import { themes } from "../src/theme/themes";

describe("Geist values", () => {
  it("converts the published Gray scale to the same hex the theme files use", () => {
    // Where the scale and the Vercel Dark theme file overlap, they agree.
    expect(gray("dark", 100)).toBe(terminal.dark.black); // #1a1a1a
    expect(gray("dark", 400)).toBe(terminal.dark.selectionBackground); // #2e2e2e
    expect(gray("dark", 700)).toBe(terminal.dark.brightBlack); // #8f8f8f
    expect(gray("dark", 1000)).toBe(terminal.dark.foreground); // #ededed
    expect(gray("light", 1000)).toBe(terminal.light.brightWhite); // #171717
  });

  it("uses the required backgrounds and the terminal page's text hierarchy", () => {
    expect(themes.dark.background).toBe("#000000");
    expect(themes.light.background).toBe("#fbfbfa");
    expect(themes.dark.text).toEqual(textHierarchy.dark);
    expect(themes.light.text).toEqual(textHierarchy.light);
  });
});
