/** The V5 dice rules, written apart from the app from the rulebook's tables. Never import from src/lib/rules here. */
export interface PlainDie {
  value: number;
  hunger: boolean;
}

/** Blood Surge dice and superficial Health healed per mend, by Blood Potency 0 to 10. */
export const SURGE: readonly number[] = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6];
export const MEND: readonly number[] = [1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5];

const SUCCESSES_OF_FACE: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1 };

/** Successes, and the app's word for the result (blank for an ordinary roll with no difficulty). */
export function outcomeOf(dice: readonly PlainDie[], difficulty: number): { successes: number; label: string } {
  let successes = 0;
  let unpairedTen = false;
  let critical = false;
  for (const d of dice) {
    successes += SUCCESSES_OF_FACE[d.value];
    if (d.value !== 10) continue;
    // Every second 10 completes a pair, and a pair is worth 4 successes, not 2.
    if (unpairedTen) {
      successes += 2;
      critical = true;
    }
    unpairedTen = !unpairedTen;
  }
  const hungerTen = dice.some((d) => d.hunger && d.value === 10);
  const hungerOne = dice.some((d) => d.hunger && d.value === 1);
  const won = difficulty > 0 ? successes >= difficulty : successes > 0;
  if (!won) return { successes, label: hungerOne ? "Bestial Failure" : difficulty > 0 ? "Failure" : "" };
  if (critical) return { successes, label: hungerTen ? "Messy Critical" : difficulty > 0 ? "Critical Win" : "Critical" };
  if (difficulty > 0) return { successes, label: "Success" };
  return { successes, label: hungerOne ? "Hunger 1 rolled" : "" };
}
