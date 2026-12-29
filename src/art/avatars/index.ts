// Pet registry: id -> scene generator. Every scene is AVATAR_W x AVATAR_H and
// uses palette indices only, so the theme colours it.
import type { PetId } from "../../lib/pets";
import type { Bitmap } from "../bitmap";
import { drawCat } from "./cat";
import { drawGhost } from "./ghost";
import { drawListener } from "./listener";
import { drawRobot } from "./robot";

export { AVATAR_H, AVATAR_W } from "./shapes";

const DRAW: Record<PetId, () => Bitmap> = { listener: drawListener, cat: drawCat, robot: drawRobot, ghost: drawGhost };
const cache = new Map<PetId, Bitmap>();

/** The pet's bitmap, drawn once per id. */
export function drawPet(id: PetId): Bitmap {
  let b = cache.get(id);
  if (!b) cache.set(id, (b = DRAW[id]()));
  return b;
}
