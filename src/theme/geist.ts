// Raw Geist values, copied from Vercel's official sources. Nothing here is
// invented: each value cites where it came from. Roles live in themes.ts.

/**
 * Vercel Dark / Vercel Light terminal themes, verbatim from
 * https://vercel.com/geist/terminal/vercel-dark.ghostty and vercel-light.ghostty
 * (linked from https://vercel.com/geist/terminal).
 */
export const terminal = {
  dark: {
    background: "#000000",
    foreground: "#ededed",
    selectionBackground: "#2e2e2e",
    // ANSI 0-15
    black: "#1a1a1a", red: "#e5484d", green: "#63c174", yellow: "#f1a10d",
    blue: "#52a9ff", magenta: "#bf7af0", cyan: "#0ac5b3", white: "#a0a0a0",
    brightBlack: "#8f8f8f", brightRed: "#fe7573", brightGreen: "#83e293", brightYellow: "#ffc983",
    brightBlue: "#97c9fe", brightMagenta: "#d7a4ff", brightCyan: "#4be6d3", brightWhite: "#ffffff",
  },
  light: {
    background: "#fbfbfa",
    foreground: "#24292f",
    selectionBackground: "#dce3ec",
    black: "#24292f", red: "#cf2f36", green: "#18703a", yellow: "#8a5300",
    blue: "#1a5fb4", magenta: "#7e3ab8", cyan: "#0b7268", white: "#4f5359",
    brightBlack: "#656a70", brightRed: "#a8242b", brightGreen: "#0f5a2c", brightYellow: "#6b3f00",
    brightBlue: "#124a8c", brightMagenta: "#622a92", brightCyan: "#085a52", brightWhite: "#171717",
  },
} as const;

/**
 * The terminal page's neutral text hierarchy (Primary / Secondary / Quiet).
 * These equal foreground, ANSI 7 and ANSI 8 in the theme files above.
 */
export const textHierarchy = {
  dark: { primary: "#ededed", secondary: "#a0a0a0", quiet: "#8f8f8f" },
  light: { primary: "#24292f", secondary: "#4f5359", quiet: "#656a70" },
} as const;

/**
 * Geist Gray scale, from the stylesheet behind https://vercel.com/geist/colors
 * (`--ds-gray-N-value`, published as HSL "0, 0%, L%"). Values are the L%.
 * Gray has 0% saturation, so hex is round(L / 100 * 255) per channel.
 */
export const grayLightness = {
  dark: { 100: 10, 200: 12, 300: 16, 400: 18, 500: 27, 600: 53, 700: 56, 800: 49, 900: 63, 1000: 93 },
  light: { 100: 95, 200: 92, 300: 90, 400: 92, 500: 79, 600: 66, 700: 56, 800: 49, 900: 30, 1000: 9 },
} as const;

export type Step = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 1000;
export type Mode = "dark" | "light";

export function gray(mode: Mode, step: Step): string {
  const v = Math.round((grayLightness[mode][step] / 100) * 255);
  const h = v.toString(16).padStart(2, "0");
  return `#${h}${h}${h}`;
}
