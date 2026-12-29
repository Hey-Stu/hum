// A grey cat sitting on the horizon, tail curled, next to a ball of yarn.
import { CLEAR, INK, PAPER, createBitmap, dither, set, type Bitmap } from "../bitmap";
import { AVATAR_H, AVATAR_W, CENTER, GROUND, blob, dots, glow, ground, hline, inEllipse, shade, sparkle } from "./shapes";

const inTriangle = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (x: number, y: number) => {
  const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
  const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
  const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};

export function drawCat(): Bitmap {
  const b = createBitmap(AVATAR_W, AVATAR_H, CLEAR);
  glow(b);
  dots(b, [[12, 8], [26, 18], [8, 34], [102, 6], [118, 16], [110, 30]]);
  sparkle(b, 20, 44);
  sparkle(b, 108, 44);
  ground(b);

  const cx = CENTER;
  const tabby = shade(0.45);

  // Tail: a thick curve from the hip that curls up the right side.
  const tail: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    tail.push([(1 - t) ** 2 * 72 + 2 * (1 - t) * t * 92 + t * t * 86, (1 - t) ** 2 * 63 + 2 * (1 - t) * t * 64 + t * t * 44]);
  }
  blob(b, (x, y) => y < GROUND && tail.some(([px, py]) => (x - px) ** 2 + (y - py) ** 2 <= 5), tabby);

  // Body with a pale chest.
  const body = inEllipse(cx, 56, 12, 12);
  blob(b, (x, y) => y < GROUND && body(x, y), (x, y) => (inEllipse(cx, 54, 5, 8)(x, y) ? PAPER : tabby(x, y)));

  // Front paws.
  for (const px of [cx - 5, cx + 5]) blob(b, inEllipse(px, 64, 3, 2), () => PAPER);
  hline(b, 0, AVATAR_W - 1, GROUND);

  // Head and ears; dithered forehead and inner ears.
  const head = inEllipse(cx, 39, 11, 9);
  const earL = inTriangle(cx - 10, 34, cx - 8, 24, cx - 2, 31);
  const earR = inTriangle(cx + 10, 34, cx + 8, 24, cx + 2, 31);
  blob(b, (x, y) => head(x, y) || earL(x, y) || earR(x, y), (x, y) => {
    if (y < 32) return dither(x, y, 0.6) ? INK : PAPER;
    return y < 34 && dither(x, y, 0.3) ? INK : PAPER;
  });

  // Eyes, nose, mouth and whiskers.
  for (const ex of [cx - 5, cx + 4]) dots(b, [[ex, 38], [ex + 1, 38], [ex, 39], [ex + 1, 39]]);
  hline(b, cx - 1, cx + 1, 42);
  dots(b, [[cx, 43], [cx - 1, 44], [cx - 2, 44], [cx + 1, 44], [cx + 2, 44]]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      set(b, cx + side * (8 + i), 41 - (i > 4 ? 1 : 0), INK);
      set(b, cx + side * (8 + i), 44 + (i > 4 ? 1 : 0), INK);
    }
  }

  // Ball of yarn.
  blob(b, inEllipse(98, 61, 5, 5), (x, y) => ((x + y) % 3 === 0 || (x - y + 99) % 4 === 0 ? INK : PAPER));

  return b;
}
