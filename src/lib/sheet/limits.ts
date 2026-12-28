/**
 * What a character may have (1.14), from rules.json, which the Python reader shares. The readers only add a note when
 * a file goes past a limit; the store and the controls keep to them.
 */
import { RULES } from "./names";
import type { Clan } from "./types";

export interface Limits {
  min: number;
  max: number;
}

const BY_GENERATION = RULES.generation as unknown as Record<string, [number, number]>;
const ANY_DOTS = RULES.specialtiesAnyDots as Record<string, number>;

export const GENERATIONS: readonly number[] = Object.keys(BY_GENERATION).map(Number);
export const THIN_BLOOD_GENERATIONS: readonly number[] = [14, 15, 16];
/** Merits, backgrounds, loresheets and flaws. Skills, attributes and Disciplines stop at 5. */
export const ADVANTAGE_DOTS_MAX: number = RULES.advantageDotsMax;

/** The Blood Potency a generation allows: 0 for a thin-blood whatever it says, no limit (0 to 10) when none is set. */
export function bloodPotencyLimits({ clan, generation }: { clan: Clan; generation: number | null }): Limits {
  if (clan.kind === "thin-blood") return { min: 0, max: 0 };
  const [min, max] = (generation !== null && BY_GENERATION[generation]) || [0, 10];
  return { min, max };
}

/** How many specialties a skill holds: one per dot, or a fixed number for Craft. */
export const specialtyLimit = (skill: string, dots: number): number => ANY_DOTS[skill] ?? dots;

/** "10th". Generations run from 4 to 16, so every one ends in "th". */
export const ordinal = (n: number) => `${n}th`;

/** "1 to 4", or "0" when there is only one choice. */
export const limitsText = ({ min, max }: Limits) => (min === max ? String(min) : `${min} to ${max}`);
