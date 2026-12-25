/** A random source returning an integer from 1 to 10. */
export type Rng = () => number;

/** Uniform d10 using rejection sampling on crypto randomness. */
export const rollD10: Rng = () => {
  const a = new Uint32Array(1);
  const limit = 4294967290;
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= limit);
  return (a[0] % 10) + 1;
};

export interface Die {
  value: number;
  hunger: boolean;
  /** One of the dice a Blood Surge added. */
  surge?: true;
}

export interface Roll {
  dice: Die[];
  difficulty: number;
  rerolled: boolean;
}

export type Outcome =
  | "critical"
  | "messy-critical"
  | "success"
  | "failure"
  | "bestial-failure"
  | "hunger-one"
  | null;

function clamp0(n: number): number {
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** Plain normal dice, surge normal dice, plain Hunger dice, surge Hunger dice; each group highest first. */
function sortDice(dice: Die[]): Die[] {
  return [...dice].sort((a, b) => Number(a.hunger) - Number(b.hunger) || Number(!!a.surge) - Number(!!b.surge) || b.value - a.value);
}

/**
 * How a pool of `total` dice splits: Hunger dice come out of the whole pool (min(Hunger, total)), and the `surge`
 * marks go on normal dice first, spilling onto Hunger dice only when there are too few normal dice.
 */
export function splitPool(total: number, hunger: number, surge: number): { normal: number; hunger: number; surgeNormal: number; surgeHunger: number } {
  const h = Math.min(Math.max(0, hunger), total);
  const normal = total - h;
  const s = Math.min(Math.max(0, surge), total);
  const surgeNormal = Math.min(s, normal);
  return { normal, hunger: h, surgeNormal, surgeHunger: s - surgeNormal };
}

/** Rolls `pool` dice (Blood Surge dice included), `surge` of them marked as surge dice. */
export function newRoll(pool: number, hunger: number, difficulty: number, rng: Rng = rollD10, surge = 0): Roll {
  const p = Math.floor(clamp0(pool));
  const split = splitPool(p, Math.floor(clamp0(hunger)), Math.floor(clamp0(surge)));
  const dice: Die[] = [];
  const add = (n: number, isHunger: boolean, isSurge: boolean) => {
    for (let i = 0; i < n; i++) dice.push(isSurge ? { value: rng(), hunger: isHunger, surge: true } : { value: rng(), hunger: isHunger });
  };
  add(split.normal - split.surgeNormal, false, false);
  add(split.surgeNormal, false, true);
  add(split.hunger - split.surgeHunger, true, false);
  add(split.surgeHunger, true, true);
  return { dice: sortDice(dice), difficulty: clamp0(difficulty), rerolled: false };
}

/** Where the normal (non-Hunger) dice sit in `roll.dice`, in display order. Die numbers count from 1 along this list. */
export function normalIndexes(roll: Roll): number[] {
  return roll.dice.flatMap((d, i) => (d.hunger ? [] : [i]));
}

/** The default Willpower pick: the highest failed (under 6) normal dice, highest first, at most 3, as die numbers. */
export function autoPicks(roll: Roll): number[] {
  return normalIndexes(roll)
    .map((at, n) => ({ n: n + 1, value: roll.dice[at].value }))
    .filter((d) => d.value < 6)
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((d) => d.n);
}

/** Re-rolls the picked normal dice (numbers from 1), keeping every die in its place. Hunger dice never change. */
export function rerollNormal(roll: Roll, picks: number[], rng: Rng = rollD10): Roll {
  const at = normalIndexes(roll);
  const dice = roll.dice.map((d) => ({ ...d }));
  for (const n of picks) dice[at[n - 1]].value = rng();
  return { dice, difficulty: roll.difficulty, rerolled: true };
}

export function summarizeRoll(roll: Roll): { successes: number; outcome: Outcome; label: string } {
  const { dice, difficulty } = roll;
  let wins = 0;
  let tens = 0;
  let hungerTen = false;
  let hungerOne = false;
  for (const d of dice) {
    if (d.value >= 6) wins++;
    if (d.value === 10) {
      tens++;
      if (d.hunger) hungerTen = true;
    }
    if (d.value === 1 && d.hunger) hungerOne = true;
  }
  const successes = wins + Math.floor(tens / 2) * 2;
  const crit = tens >= 2;
  let outcome: Outcome = null;
  let label = "";
  if (difficulty > 0) {
    if (successes >= difficulty) {
      if (crit) {
        outcome = hungerTen ? "messy-critical" : "critical";
        label = hungerTen ? "Messy Critical" : "Critical Win";
      } else {
        outcome = "success";
        label = "Success";
      }
    } else if (hungerOne) {
      outcome = "bestial-failure";
      label = "Bestial Failure";
    } else {
      outcome = "failure";
      label = "Failure";
    }
  } else if (crit) {
    outcome = hungerTen ? "messy-critical" : "critical";
    label = hungerTen ? "Messy Critical" : "Critical";
  } else if (hungerOne && successes === 0) {
    outcome = "bestial-failure";
    label = "Bestial Failure";
  } else if (hungerOne) {
    outcome = "hunger-one";
    label = "Hunger 1 rolled";
  }
  return { successes, outcome, label };
}
