// One-bit-ish pixel art: a grid of palette indices, upscaled with crisp
// (nearest-neighbour) pixels before it reaches the engine.
import type { Rgb } from "../theme/tokens";

export const CLEAR = 0;
export const INK = 1;
export const PAPER = 2;
export const MID = 3;
export const RULE = 4;
export const ACCENT = 5;
export const ACCENT_STRONG = 6;
/** First of the data-series colours (one per usage source): SERIES + index. */
export const SERIES = 16;

export interface Bitmap {
  width: number;
  height: number;
  /** Palette index per pixel, row-major. */
  data: Uint8Array;
}

export function createBitmap(width: number, height: number, fill = CLEAR): Bitmap {
  return { width, height, data: new Uint8Array(width * height).fill(fill) };
}

export function set(b: Bitmap, x: number, y: number, v: number): void {
  if (x < 0 || y < 0 || x >= b.width || y >= b.height) return;
  b.data[y * b.width + x] = v;
}

// 4x4 Bayer matrix, values 0..15.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** True when an ordered-dither pixel at (x, y) should be ink for a tone 0 (paper) .. 1 (ink). */
export function dither(x: number, y: number, tone: number): boolean {
  return tone * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;
}

export interface Raster {
  rgba: Uint8Array;
  width: number;
  height: number;
}

/** Upscales by an integer factor into straight RGBA. */
export function toRgba(b: Bitmap, scale: number, colors: Record<number, Rgb>): Raster {
  const width = b.width * scale;
  const height = b.height * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < width; x++) {
      const v = b.data[sy * b.width + Math.floor(x / scale)];
      const c = colors[v];
      if (!c) continue;
      const o = (y * width + x) * 4;
      rgba[o] = c[0];
      rgba[o + 1] = c[1];
      rgba[o + 2] = c[2];
      rgba[o + 3] = 255;
    }
  }
  return { rgba, width, height };
}
