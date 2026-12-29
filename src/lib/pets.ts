// Pets for the Usage profile: ids, labels and the config value. The art
// lives in src/art/avatars; "none" hides it.
export const PETS = ["listener", "cat", "robot", "ghost"] as const;
export type PetId = typeof PETS[number];
export type AvatarChoice = PetId | "none";

export const DEFAULT_AVATAR: AvatarChoice = "listener";
export const AVATAR_CHOICES: readonly AvatarChoice[] = [...PETS, "none"];

export const AVATAR_LABELS: Record<AvatarChoice, string> = {
  listener: "Listener", cat: "Cat", robot: "Robot", ghost: "Ghost", none: "None",
};

export const isAvatarChoice = (v: unknown): v is AvatarChoice => (AVATAR_CHOICES as readonly unknown[]).includes(v);
