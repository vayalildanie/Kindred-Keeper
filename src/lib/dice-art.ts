import { withBase } from "./base-path";

/**
 * Which Dark Pack dice symbol a die shows when the Dice Symbols setting is on (art in public/dice-art/, not MIT).
 * Normal dice: 1–5 blank, 6–9 ankh, 10 ankh with stars. Hunger dice: 1 skull, 2–5 blank, 6–9 ankh, 10 fanged ankh.
 */
export type DieFace = "blank" | "success" | "crit" | "messy" | "bestial";

const FACES = ["success", "crit", "messy", "bestial"] as const;

export function dieFace(value: number, hunger: boolean): DieFace {
  if (value === 10) return hunger ? "messy" : "crit";
  if (value >= 6) return "success";
  return hunger && value === 1 ? "bestial" : "blank";
}

/** A Rouse die only passes (6+) or fails, so it shows an ankh or nothing. */
export function rouseFace(value: number): DieFace {
  return value >= 6 ? "success" : "blank";
}

/** CSS variables (`--die-<face>`) holding each symbol's URL for the tile masks in neon.css. */
export function diceArtVars(): Record<`--die-${(typeof FACES)[number]}`, string> {
  return Object.fromEntries(FACES.map((f) => [`--die-${f}`, `url("${withBase(`/dice-art/${f}.svg`)}")`])) as Record<
    `--die-${(typeof FACES)[number]}`,
    string
  >;
}
