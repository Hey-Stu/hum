// Pixel weather icons on an n x n grid (designed at 16, scales to any n).
// Two tones only: INK for outlines and rain/snow, MID for dithered fills.
// Pure, no engine imports.
import type { Condition } from "../lib/weather";
import { CLEAR, INK, MID, PAPER, createBitmap, dither, set, type Bitmap } from "./bitmap";

type Plot = (x: number, y: number, v: number) => void;

function fillDisc(plot: Plot, cx: number, cy: number, r: number, v: (x: number, y: number) => number) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) plot(x, y, v(x, y));
}

function line(plot: Plot, x0: number, y0: number, x1: number, y1: number, v = INK) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) plot(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), v);
}

/** Sun: dithered disc with an ink rim and eight rays. */
function sun(plot: Plot, u: number, cx: number, cy: number, r: number, frame = 0) {
  fillDisc(plot, cx, cy, r, (x, y) => (dither(x, y, 0.5) ? MID : PAPER));
  for (let a = 0; a < 360; a += 3) {
    const t = (a * Math.PI) / 180;
    plot(Math.round(cx - 0.5 + Math.cos(t) * r), Math.round(cy - 0.5 + Math.sin(t) * r), INK);
  }
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4;
    const r0 = r + 1.5 * u;
    const lift = frame === 2 || (frame !== 0 && k % 2 === 0) ? 1.5 : 0;
    const r1 = r + (3 + lift) * u;
    line(plot, Math.round(cx - 0.5 + Math.cos(t) * r0), Math.round(cy - 0.5 + Math.sin(t) * r0), Math.round(cx - 0.5 + Math.cos(t) * r1), Math.round(cy - 0.5 + Math.sin(t) * r1));
  }
}

/** Cloud: three overlapping discs on a flat base, outlined in ink. */
function cloud(b: Bitmap, u: number, x0: number, y0: number, w: number, tone: number) {
  const shape = createBitmap(b.width, b.height, CLEAR);
  const inShape: Plot = (x, y) => set(shape, x, y, PAPER);
  const base = y0 + 5 * u;
  fillDisc(inShape, x0 + 3 * u, base - 1.5 * u, 2.5 * u, () => PAPER);
  fillDisc(inShape, x0 + 6.5 * u, base - 3 * u, 3.5 * u, () => PAPER);
  fillDisc(inShape, x0 + w - 3 * u, base - 2 * u, 2.8 * u, () => PAPER);
  for (let y = Math.floor(base - 2.5 * u); y < base; y++) for (let x = Math.floor(x0 + 2 * u); x < x0 + w - 2 * u; x++) set(shape, x, y, PAPER);
  for (let y = Math.floor(base); y < b.height; y++) for (let x = 0; x < b.width; x++) set(shape, x, y, CLEAR);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < b.width && y < b.height && shape.data[y * b.width + x] !== CLEAR;
  for (let y = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++) {
      if (!on(x, y)) continue;
      const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
      set(b, x, y, edge ? INK : dither(x, y, tone) ? MID : PAPER);
    }
}

/** Frame zero is the resting sprite and part of the hover loop. */
export function drawWeatherIcon(condition: Condition, n = 16, frame = 0): Bitmap {
  const b = createBitmap(n, n, CLEAR);
  const u = n / 16;
  const plot: Plot = (x, y, v) => set(b, x, y, v);
  const swell = frame === 2 ? 1.5 : frame === 0 ? 0 : 0.75;
  switch (condition) {
    case "clear":
      sun(plot, u, 8 * u, 8 * u, 3.5 * u, frame);
      break;
    case "partly-cloudy":
      sun(plot, u, 6 * u, 6 * u, 2.6 * u);
      cloud(b, u, (3 - swell) * u, 8 * u, 12 * u, 0.15);
      break;
    case "cloudy":
      cloud(b, u, (1 + swell) * u, 6 * u, 14 * u, 0.3);
      break;
    case "rain":
      cloud(b, u, 1 * u, 3 * u, 14 * u, 0.45);
      for (const x of [3, 7, 11]) {
        line(plot, Math.round((x + 1) * u), Math.round((10 + frame) * u), Math.round(x * u), Math.round((14 + frame) * u));
      }
      break;
    case "snow":
      cloud(b, u, 1 * u, 3 * u, 14 * u, 0.2);
      for (const [dx, dy] of [[3, 11], [7, 13], [11, 11], [5, 15], [9, 15]]) {
        const sway = frame === 2 ? (dx < 7 ? -1 : 1) : 0;
        const fall = 11 + (dy - 11 + frame) % 5;
        const cx = Math.round((dx + sway) * u);
        const cy = Math.round(fall * u) - 1;
        const r = Math.max(0, Math.round(0.6 * u));
        for (let i = -r; i <= r; i++) {
          plot(cx + i, cy, INK);
          plot(cx, cy + i, INK);
        }
      }
      break;
    case "storm": {
      cloud(b, u, 1 * u, 3 * u, 14 * u, 0.6);
      const bolt = [[9, 9], [6, 12.5], [8.5, 12.5], [6, 15.5]];
      const trace = (offset: number, ink: number) => {
        for (let i = 1; i < bolt.length; i++) {
          const [x0, y0] = bolt[i - 1];
          const [x1, y1] = bolt[i];
          line(plot, Math.round((x0 + offset) * u), Math.round(y0 * u), Math.round((x1 + offset) * u), Math.round(y1 * u), ink);
        }
      };
      if (frame === 2) trace(-1, MID);
      if (frame > 0) trace(1, MID);
      trace(0, INK);
      break;
    }
  }
  return b;
}

/** Packs the hover frames into one image so they share a single texture. */
export function drawWeatherSprite(condition: Condition, size: number, frames: number): Bitmap {
  const sprite = createBitmap(size * frames, size);
  for (let frame = 0; frame < frames; frame++) {
    const icon = drawWeatherIcon(condition, size, frame);
    for (let y = 0; y < size; y++) {
      sprite.data.set(icon.data.subarray(y * size, (y + 1) * size), y * sprite.width + frame * size);
    }
  }
  return sprite;
}

/** Empty agenda: a calendar page with binder rings and a dithered day grid. */
export function drawEmptyCalendar(n = 24): Bitmap {
  const b = createBitmap(n, n, CLEAR);
  const u = n / 24;
  const x0 = Math.round(3 * u), x1 = Math.round(21 * u), y0 = Math.round(5 * u), y1 = Math.round(21 * u);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      const header = y < y0 + Math.round(4 * u);
      set(b, x, y, edge ? INK : header ? (dither(x, y, 0.55) ? MID : PAPER) : PAPER);
    }
  for (const rx of [7, 17]) for (let y = Math.round(3 * u); y <= y0 + Math.round(1 * u); y++) set(b, Math.round(rx * u), y, INK);
  // Day grid: 4 x 3 cells as dots, one ringed (today, nothing on it).
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      const cx = Math.round((6 + col * 4) * u);
      const cy = Math.round((12 + row * 3) * u);
      set(b, cx, cy, MID);
    }
  return b;
}
