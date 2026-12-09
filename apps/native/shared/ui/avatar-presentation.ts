// Avatar tone + initials: how a person shows when there is no photo. Domain-
// free (a name in, a colour or letters out), so every feature may use it.

const WHITESPACE_RE = /\s+/u;

export const AVATAR_PALETTE = [
  "#E8B5AA", // rose
  "#B5CFC6", // sage
  "#D4B59E", // peach
  "#D6B7C2", // mauve
  "#E6D4B8", // sand
  "#C9D5C0", // moss
  "#E2C5B0", // clay
] as const;

/** Deterministic pastel tone for a seed (partner name or id). */
export function avatarTone(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) % 4096;
  }
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length] ?? AVATAR_PALETTE[0];
}

/** First + last initial ("Anna de Vries" → "AV"); "?" when empty. */
export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "?";
  }
  const parts = trimmed.split(WHITESPACE_RE);
  const first = parts[0] ?? "";
  if (parts.length === 1) {
    return first.charAt(0).toUpperCase();
  }
  const last = parts.at(-1) ?? "";
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

/** Single leading initial ("Anna" → "A"); "?" when empty. */
export function firstInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "?";
}
