// The original scene: a headphone-wearing figure between mountains.
import { CLEAR, INK, PAPER, createBitmap, dither, set, type Bitmap } from "../bitmap";
import { AVATAR_H, AVATAR_W, CENTER, GROUND, disc, dots, glow, ground, hline, mountain, ring } from "./shapes";

export function drawListener(): Bitmap {
  const b = createBitmap(AVATAR_W, AVATAR_H, CLEAR);
  glow(b);

  // Stars and a couple of wind dashes.
  dots(b, [[10, 6], [22, 15], [104, 9], [117, 20], [96, 3], [6, 30]]);
  for (const [x, y, w] of [[4, 44, 6], [14, 50, 4], [104, 40, 7], [112, 47, 5]]) hline(b, x, x + w - 1, y);

  mountain(b, 2, 16, 30, 50);
  mountain(b, 18, 30, 46, 44);
  mountain(b, 86, 100, 116, 46);
  mountain(b, 104, 114, 126, 54);
  ground(b);

  // Torso (dithered sweater) standing on the ground.
  const fx = CENTER;
  for (let y = 50; y <= GROUND - 1; y++) {
    const half = 7 + Math.floor((y - 50) / 3);
    for (let x = fx - half; x <= fx + half; x++) {
      const edge = x === fx - half || x === fx + half || y === 50;
      set(b, x, y, edge || dither(x, y, 0.55) ? INK : PAPER);
    }
  }
  // Collar.
  hline(b, fx - 3, fx + 3, 50, PAPER);
  dots(b, [[fx - 3, 51], [fx + 3, 51]]);

  // Head with a dithered hair cap.
  const head = { x: fx, y: 38, r: 11 };
  disc(b, head.x, head.y, head.r, () => PAPER);
  ring(b, head.x, head.y, head.r);
  disc(b, head.x, head.y, head.r - 1, (x, y) => (y < head.y - 4 ? (dither(x, y, 0.8) ? INK : PAPER) : null));

  // Headphones: band over the head and solid ear cups.
  for (let a = 0; a <= 180; a++) {
    const t = Math.PI + (a / 180) * Math.PI;
    set(b, Math.round(head.x + Math.cos(t) * (head.r + 2)), Math.round(head.y - 1 + Math.sin(t) * (head.r + 2)), INK);
  }
  for (const side of [-1, 1]) {
    const cx = head.x + side * (head.r + 1);
    for (let y = head.y - 3; y <= head.y + 4; y++) hline(b, cx - 2, cx + 2, y);
  }

  // Eyes and a small smile.
  for (const ex of [head.x - 4, head.x + 3]) dots(b, [[ex, head.y], [ex + 1, head.y], [ex, head.y + 1], [ex + 1, head.y + 1]]);
  hline(b, head.x - 2, head.x + 2, head.y + 5);
  dots(b, [[head.x - 3, head.y + 4], [head.x + 3, head.y + 4]]);

  // Music notes drifting from the headphones.
  const note = (nx: number, ny: number) => {
    for (let y = ny; y < ny + 6; y++) set(b, nx + 2, y, INK);
    dots(b, [[nx, ny + 5], [nx + 1, ny + 5], [nx, ny + 6], [nx + 1, ny + 6], [nx + 2, ny + 6], [nx + 3, ny], [nx + 4, ny + 1]]);
  };
  note(84, 22);
  note(40, 18);

  return b;
}
