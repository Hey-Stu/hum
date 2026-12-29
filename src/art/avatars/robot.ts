// A small boxy robot with a screen face, next to a potted sprout.
import { CLEAR, INK, PAPER, createBitmap, type Bitmap } from "../bitmap";
import { AVATAR_H, AVATAR_W, CENTER, GROUND, blob, disc, dots, glow, ground, hline, inEllipse, inRect, mountain, shade, vline } from "./shapes";

/** Rectangle with its four corner pixels cut off. */
const inRounded = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) =>
  inRect(x0, y0, x1, y1)(x, y) && !((x === x0 || x === x1) && (y === y0 || y === y1));

export function drawRobot(): Bitmap {
  const b = createBitmap(AVATAR_W, AVATAR_H, CLEAR);
  glow(b);
  dots(b, [[8, 10], [20, 4], [30, 20], [100, 8], [114, 18], [122, 4]]);
  mountain(b, 0, 12, 26, 52);
  mountain(b, 104, 116, 128, 50);
  ground(b);

  const cx = CENTER;

  // Antenna.
  vline(b, cx, 20, 25);
  disc(b, cx, 18, 2, () => INK);

  // Arms with round hands.
  for (const ax of [cx - 20, cx + 15]) {
    blob(b, inRounded(ax, 48, ax + 5, 58), () => PAPER);
    blob(b, inEllipse(ax + 2.5, 60, 3, 2), shade(0.6));
  }

  // Body with a chest panel: three lights and a level bar.
  blob(b, inRounded(cx - 14, 47, cx + 14, GROUND - 1), shade(0.4));
  blob(b, inRect(cx - 8, 51, cx + 8, 60), () => PAPER);
  for (const lx of [cx - 5, cx - 1, cx + 3]) dots(b, [[lx, 54], [lx + 1, 54], [lx, 55], [lx + 1, 55]]);
  hline(b, cx - 5, cx + 1, 58);

  // Neck and ear bolts.
  blob(b, inRect(cx - 3, 44, cx + 3, 47), shade(0.6));
  for (const ex of [cx - 15, cx + 13]) blob(b, inRect(ex, 31, ex + 2, 37), () => INK);

  // Head with a dark screen face.
  blob(b, inRounded(cx - 13, 25, cx + 13, 44), () => PAPER);
  blob(b, inRounded(cx - 10, 28, cx + 10, 41), () => INK);
  for (const ex of [cx - 6, cx + 4]) blob(b, inRect(ex, 31, ex + 2, 34), () => PAPER);
  hline(b, cx - 3, cx + 3, 38, PAPER);
  dots(b, [[cx - 4, 37], [cx + 4, 37]], PAPER);

  // Potted sprout.
  blob(b, (x, y) => y >= 58 && y < GROUND && Math.abs(x - 96) <= 5 - Math.floor((y - 58) / 4), shade(0.3));
  vline(b, 96, 50, 57);
  blob(b, inEllipse(92, 51, 4, 2), shade(0.5));
  blob(b, inEllipse(100, 48, 4, 2), shade(0.5));

  return b;
}
