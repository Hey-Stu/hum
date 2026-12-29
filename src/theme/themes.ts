// Colour roles for each theme. Components only ever see these roles.
// Rules: 100-300 backgrounds, 400-600 borders, 700-800 high-contrast fills,
// 900 secondary text, 1000 primary text. Text levels come from the terminal
// theme files; the Gray scale is used for borders and fills.
import { claudeOrange } from "./brand";
import { gray, terminal, textHierarchy, type Mode } from "./geist";

function theme(mode: Mode) {
  const term = terminal[mode];
  const text = textHierarchy[mode];
  return {
    mode,
    background: term.background, // Dark: pure black. Light: #FBFBFA.
    text: {
      primary: text.primary, // values
      secondary: text.secondary, // labels
      quiet: text.quiet, // timestamps, paths, hints
    },
    track: gray(mode, 200), // empty track behind forecast range bars (100-300: backgrounds)
    border: gray(mode, 500), // dividers (gray-400 light is lighter than 300, so it barely shows)
    borderStrong: gray(mode, 600), // header rule, badge, tab bar outline
    fillActive: gray(mode, 700), // active tab
    // Text on gray-700: the dark end of each theme, for at least 4.5:1 contrast.
    textOnFill: mode === "dark" ? term.background : gray(mode, 1000),
    // Data accent: Purple, which the terminal page calls "Accent" (forecast range bars).
    accent: term.magenta,
    accentStrong: term.brightMagenta,
    // One data colour per agent tool on the usage chart, always shown with a
    // text label. Claude: Anthropic's brand orange (brand.ts). Codex: Geist cyan,
    // the one ANSI colour that is neither semantic nor the Purple accent.
    usage: { claude: claudeOrange, codex: term.cyan },
    // Semantic colours, only for meaning and always with a text label
    // (FAIL / PASS / WARN / INFO on the terminal page). Unused on this screen.
    semantic: { error: term.red, success: term.green, warning: term.yellow, info: term.blue },
    // Pixel art palette: Geist colours only.
    art: {
      ink: text.primary,
      mid: gray(mode, 600),
      paper: term.background,
      accent: term.magenta,
      accentStrong: term.brightMagenta,
      usage: { claude: claudeOrange, codex: term.cyan },
    },
  } as const;
}

export const themes = { dark: theme("dark"), light: theme("light") } as const;
export type Theme = ReturnType<typeof theme>;
export type { Mode };
