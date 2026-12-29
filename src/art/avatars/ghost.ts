// A friendly ghost floating above its shadow, with sparkles around it.
import { CLEAR, INK, PAPER, createBitmap, dither, set, type Bitmap } from "../bitmap";
import { AVATAR_H, AVATAR_W, CENTER, GROUND, blob, dots, glow, ground, inEllipse, sparkle } from "./shapes";

export function drawGhost(): Bitmap {
  const b = createBitmap(AVATAR_W, AVATAR_H, CLEAR);
  glow(b);
  dots(b, [[10, 12], [24, 6], [6, 40], [104, 4], [120, 14], [116, 38]]);
  sparkle(b, 30, 30);
  sparkle(b, 98, 24);
  sparkle(b, 106, 52);
  ground(b);

  const cx = CENTER;

  // Shadow on the ground.
  for (let y = GROUND - 3; y < GROUND; y++) {
    for (let x = cx - 14; x <= cx + 14; x++) if (inEllipse(cx, GROUND - 1, 13, 2.5)(x, y) && dither(x, y, 0.5)) set(b, x, y, INK);
  }

  // Body: a dome over a straight skirt with a wavy hem.
  const top = 36;
  const r = 13;
  const hem = (x: number) => 55 + Math.round(2 * Math.sin(((x - (cx - r)) / (2 * r)) * Math.PI * 6));
  const body = (x: number, y: number) =>
    inEllipse(cx, top, r, r)(x, y) || (Math.abs(x - cx) <= r && y >= top && y <= hem(x));
  blob(b, body, () => PAPER);

  // Eyes, blush and an "o" mouth.
  for (const ex of [cx - 6, cx + 4]) blob(b, inEllipse(ex + 1, 37, 1.6, 2.6), () => INK);
  for (const bx of [cx - 9, cx + 7]) for (let y = 41; y <= 42; y++) for (let x = bx; x <= bx + 2; x++) if (dither(x, y, 0.5)) set(b, x, y, INK);
  blob(b, inEllipse(cx, 44, 1.5, 1.5), () => PAPER);

  return b;
}
