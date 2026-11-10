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

function sortDice(dice: Die[]): Die[] {
  return [...dice].sort((a, b) => Number(a.hunger) - Number(b.hunger) || b.value - a.value);
}

export function newRoll(pool: number, hunger: number, difficulty: number, rng: Rng = rollD10): Roll {
  const p = Math.floor(clamp0(pool));
  const h = Math.min(Math.floor(clamp0(hunger)), p);
  const dice: Die[] = [];
  for (let i = 0; i < p - h; i++) dice.push({ value: rng(), hunger: false });
  for (let i = 0; i < h; i++) dice.push({ value: rng(), hunger: true });
  return { dice: sortDice(dice), difficulty: clamp0(difficulty), rerolled: false };
}

/** Spend Willpower: reroll the lowest three regular dice, once. */
export function rerollWillpower(roll: Roll, rng: Rng = rollD10): { roll: Roll; count: number } {
  const dice = roll.dice.map((d) => ({ ...d }));
  const regular = dice.filter((d) => !d.hunger).sort((a, b) => a.value - b.value);
  const count = Math.min(3, regular.length);
  for (let i = 0; i < count; i++) regular[i].value = rng();
  return { roll: { dice: sortDice(dice), difficulty: roll.difficulty, rerolled: true }, count };
}

export function summarizeRoll(roll: Roll): { successes: number; outcome: Outcome; label: string; canReroll: boolean } {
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
  const canReroll = !roll.rerolled && dice.some((d) => !d.hunger);
  return { successes, outcome, label, canReroll };
}
