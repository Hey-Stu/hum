import { describe, expect, it } from "vitest";
import { AVATAR_H, AVATAR_W, drawPet } from "../src/art/avatars";
import { CLEAR, INK, MID, PAPER } from "../src/art/bitmap";
import { PETS } from "../src/lib/pets";

describe("pets", () => {
  it.each(PETS)("%s fills the shared canvas with art palette indices only", (id) => {
    const b = drawPet(id);
    expect([b.width, b.height]).toEqual([AVATAR_W, AVATAR_H]);
    expect(new Set(b.data)).toEqual(new Set([CLEAR, INK, PAPER, MID]));
  });

  it("draws each pet differently", () => {
    const keys = PETS.map((id) => Buffer.from(drawPet(id).data).toString("base64"));
    expect(new Set(keys).size).toBe(PETS.length);
  });
});
