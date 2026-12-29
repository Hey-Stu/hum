// Drawing helpers shared by the pet scenes. All scenes use the same canvas
// and horizon so switching pets never shifts the profile layout.
import { CLEAR, INK, MID, PAPER, dither, set, type Bitmap } from "../bitmap";

export const AVATAR_W = 128;
export const AVATAR_H = 80;
export const GROUND = 66;
export const CENTER = AVATAR_W / 2;

export type Paint = (x: number, y: number) => number | null;

export function disc(b: Bitmap, cx: number, cy: number, r: number, paint: Paint) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) {
        const v = paint(x, y);
        if (v !== null) set(b, x, y, v);
      }
    }
  }
}

export function ring(b: Bitmap, cx: number, cy: number, r: number, v = INK) {
  for (let a = 0; a < 720; a++) {
    const t = (a / 720) * Math.PI * 2;
    set(b, Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), v);
  }
}

/**
 * Fills every pixel inside `mask` and outlines it in ink: a pixel is edge
 * when one of its four neighbours is outside the shape.
 */
export function blob(b: Bitmap, mask: (x: number, y: number) => boolean, fill: Paint) {
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (!mask(x, y)) continue;
      const edge = !mask(x - 1, y) || !mask(x + 1, y) || !mask(x, y - 1) || !mask(x, y + 1);
      const v = edge ? INK : fill(x, y);
      if (v !== null) set(b, x, y, v);
    }
  }
}

export const inRect = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1;

export const inEllipse = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

export function hline(b: Bitmap, x0: number, x1: number, y: number, v = INK) {
  for (let x = x0; x <= x1; x++) set(b, x, y, v);
}

export function vline(b: Bitmap, x: number, y0: number, y1: number, v = INK) {
  for (let y = y0; y <= y1; y++) set(b, x, y, v);
}

export function dots(b: Bitmap, points: number[][], v = INK) {
  for (const [x, y] of points) set(b, x, y, v);
}

/** The big dithered disc behind every pet, darker at the top. */
export function glow(b: Bitmap, cx = CENTER, cy = 32, r = 27) {
  disc(b, cx, cy, r, (x, y) => {
    const tone = 0.7 - 0.55 * ((y - (cy - r)) / (r * 2));
    return dither(x, y, tone) ? MID : null;
  });
}

/** Horizon line with dotted earth that gets denser further down. */
export function ground(b: Bitmap) {
  hline(b, 0, b.width - 1, GROUND);
  for (let y = GROUND + 1; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) set(b, x, y, dither(x, y, 0.12 + (y - GROUND) * 0.012) ? MID : CLEAR);
  }
}

/** Triangle peak with a lit left face and a shaded right face. */
export function mountain(b: Bitmap, left: number, peakX: number, right: number, peakY: number) {
  for (let y = peakY; y < GROUND; y++) {
    const f = (y - peakY) / (GROUND - peakY);
    const x0 = Math.round(peakX - (peakX - left) * f);
    const x1 = Math.round(peakX + (right - peakX) * f);
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === peakY;
      const tone = x < peakX ? 0.18 : 0.62;
      set(b, x, y, edge || dither(x, y, tone) ? INK : PAPER);
    }
  }
}

/** Four-point sparkle centred on (x, y). */
export function sparkle(b: Bitmap, x: number, y: number) {
  dots(b, [[x, y - 2], [x, y - 1], [x - 2, y], [x - 1, y], [x, y], [x + 1, y], [x + 2, y], [x, y + 1], [x, y + 2]]);
}

/** Paper with ink dithered in at `tone`. */
export const shade = (tone: number): Paint => (x, y) => (dither(x, y, tone) ? INK : PAPER);
