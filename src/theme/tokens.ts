// Every colour, font, size and spacing value the UI uses lives here.
// Components never hard-code numbers or colours: they read `Tokens`.
//
// Sizes are written in "units". One unit follows the terminal's font size (see
// `unitFor`), so the dashboard keeps one size like terminal text does and only
// shrinks when the pane is too small for it. Swap this file to change the design system.

import { themes, type Mode } from "./themes";

export type Rgb = readonly [number, number, number];
export type { Mode };

export const fonts = {
  // Font files are relative to the project root.
  faces: [
    { family: "Geist Mono", file: "assets/fonts/GeistMono-Regular.ttf", weight: 400 },
    { family: "Geist Mono", file: "assets/fonts/GeistMono-Bold.ttf", weight: 700 },
  ],
  body: ["Geist Mono", "monospace"],
  weightRegular: 400,
  weightBold: 700,
} as const;

// Font sizes, in units.
export const type = {
  header: 1.0,
  path: 1.0, // "/dev/user" style section labels
  name: 2.4,
  handle: 1.15,
  badge: 0.95,
  statLabel: 1.0,
  statValue: 2.6,
  summary: 1.1,
  tab: 1.1,
  // Weather
  weatherTemp: 2.2,
  attribution: 0.85, // data source credit, e.g. Open-Meteo
  // Agenda
  agendaDate: 2.2,
  agendaSummary: 1.05,
  eventTime: 1.0,
  eventTitle: 1.2,
  eventMeta: 0.95,
  status: 0.8,
  upcomingDay: 1.0,
  upcomingItem: 0.95,
  emptyTitle: 1.3,
  emptyHint: 1.0,
  loading: 1.0,
} as const;

// Spacing and stroke sizes, in units.
export const space = {
  pagePad: 1.4,
  shortcutsWidth: 26,
  shortcutKeyWidth: 6,
  shortcutsOffset: 1.8,
  settingsWidth: 36,
  settingsInputHeight: 2.0,
  gapXs: 0.3,
  gapS: 0.6,
  gapM: 1.0,
  gapL: 1.6,
  gapXl: 2.4,
  hairline: 0.09, // thin divider thickness
  dash: 0.35, // dash length in dashed dividers
  dashGap: 0.3,
  badgePadX: 0.6,
  badgePadY: 0.2,
  tabPadY: 0.45,
  barGap: 0.45,
  barLaneGap: 0.22,
  barGlowRadius: 1.1,
  artPixel: 0.18, // size of one pixel-art "pixel"
  chartPixel: 0.27, // activity chart pixel: coarser, so the bar dithers read
  profileArtPixel: 0.14,
  weatherIconPixel: 0.3,
  forecastIconPixel: 0.24,
  weatherCurrentWidth: 25,
  emptyArtPixel: 0.3, // agenda empty-state illustration pixel
  statusWidth: 5.2, // NOW / NEXT column
  timeWidth: 12.5, // event time column
  rowGap: 0.75,
  statusPadX: 0.35,
  statusPadY: 0.1,
  swatch: 0.7, // chart legend colour square
} as const;

// Pixel-art grid sizes (art pixels per side) and list limits. Unitless.
export const art = {
  weatherIconGrid: 16,
  emptyArtGrid: 24,
} as const;

// Weather icons loop through these frames while hovered.
export const weatherHover = { frameCount: 4, frameMs: 90 } as const;

// Activity chart look (unitless: fractions, dither tones 0 = background .. 1 = accent, art pixels).
export const chart = {
  minBarFraction: 0.08, // single-source chart
  minPairedBarHeight: 2, // art pixels for nonzero usage in a paired lane
  toneOldest: 0.2,
  toneNewest: 0.55,
  ceilingGap: 2, // art pixels between dotted peak line and bars
  ceilingDotStep: 2, // art pixels between dots
  glowOpacity: { dark: 0.85, light: 0.68 },
} as const;

// Pane-to-unit mapping. The layout is designed on a grid this many units wide
// and tall. A unit is `unitOfBase` x the terminal's base font size; a smaller
// pane shrinks it to fit, down to `minUnitOfBase`. A bigger pane adds margin.
export const layout = {
  designWidth: 76,
  designHeight: 54,
  minUnitOfBase: 0.6,
  unitOfBase: 0.75, // full size: 1 unit = 0.75 x the terminal's text size
  chartDays: 14,
  forecastDays: 5,
  upcomingDays: 3,
  upcomingPerDay: 3,
} as const;

export function unitFor(width: number, height: number, basePx: number): number {
  const fit = Math.min(width / layout.designWidth, height / layout.designHeight);
  return Math.max(basePx * layout.minUnitOfBase, Math.min(basePx * layout.unitOfBase, fit));
}

export type Tokens = ReturnType<typeof resolveTokens>;

/** Resolves unit-based tokens to pixel values for one unit size and theme. */
export function resolveTokens(unit: number, mode: Mode) {
  const px = (n: number) => Math.max(1, Math.round(n * unit));
  const map = <T extends Record<string, number>>(o: T) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, px(v)])) as { [K in keyof T]: number };
  return {
    unit,
    color: themes[mode],
    font: fonts,
    chart,
    art,
    type: map(type),
    space: map(space),
  };
}

/** "#rrggbb" -> [r, g, b], for the pixel-art encoder. */
export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
