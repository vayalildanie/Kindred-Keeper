/**
 * The Willpower re-roll before it runs: which dice it takes, or why it can't. The command, the "About to roll" pop-up
 * and the Willpower chip all ask here, so they can't disagree.
 */
import type { Sheet, Track } from "@/lib/sheet/types";
import { expandAlias, parseCommand, splitLast } from "./command";
import { autoPicks, normalIndexes, type Roll } from "./dice";
import { chances, type Odds } from "./odds";

/** `picks` are die numbers, counted from 1 along the roll's normal dice. */
export type WillpowerPlan = { ok: true; roll: Roll; picks: number[] } | { ok: false; reason: string };

const refuse = (reason: string): WillpowerPlan => ({ ok: false, reason });

/** The dice a Willpower re-roll of `last` takes: the player's `picks`, checked, or (null) the automatic choice. */
export function planWillpower(last: Roll | null, track: Track, picks: number[] | null): WillpowerPlan {
  if (last === null) return refuse("Nothing to re-roll yet");
  if (last.rerolled) return refuse("That roll already used its Willpower re-roll");
  if (track.superficial + track.aggravated >= track.max) return refuse("Impaired: no undamaged Willpower to spend");
  const normal = normalIndexes(last).length;
  if (normal === 0) return refuse("That roll has no normal dice to re-roll");
  if (picks === null) {
    const auto = autoPicks(last);
    if (auto.length === 0) return refuse("No failed normal dice. Pick dice by number, e.g. willpower 1 2 3");
    return { ok: true, roll: last, picks: auto };
  }
  for (const [i, n] of picks.entries()) {
    if (!Number.isInteger(n) || n < 1 || n > normal) return refuse(`There is no normal die ${n}`);
    if (picks.indexOf(n) !== i) return refuse(`Die ${n} is picked twice`);
  }
  return { ok: true, roll: last, picks };
}

/**
 * The plan for the line being typed; null unless it is one Willpower command. After another command
 * ("(dex) diff 2; willpower") there is nothing to show: the roll it would re-roll doesn't exist yet.
 */
export function previewWillpower(input: string, sheet: Sheet, last: Roll | null): WillpowerPlan | null {
  if (splitLast(input).head) return null;
  const line = expandAlias(input).replace(/[\s,]+$/, "");
  if (!/^\s*\/?willpower(?:[\s,]+\d+)*$/i.test(line)) return null;
  const c = parseCommand(line, sheet);
  if (c?.kind === "error") return refuse(c.message);
  return c?.kind === "willpower" ? planWillpower(last, sheet.tracking.willpower, c.picks) : null;
}

/** The line the Willpower chip writes: the automatic dice in number order, and where they sit, to be selected. */
export function suggestWillpower(last: Roll | null, track: Track): { value: string; start: number; end: number } {
  const plan = planWillpower(last, track, null);
  const command = "willpower ";
  const value = command + (plan.ok ? [...plan.picks].sort((a, b) => a - b).join(" ") : "");
  return { value, start: command.length, end: value.length };
}

/** The odds of a Willpower re-roll: the picked dice are rolled, the rest count as they lie. Null without a difficulty. */
export function willpowerOdds(plan: WillpowerPlan): Odds | null {
  if (!plan.ok || plan.roll.difficulty === 0) return null;
  const at = normalIndexes(plan.roll);
  const rolled = new Set(plan.picks.map((n) => at[n - 1]));
  return chances(plan.picks.length, 0, plan.roll.difficulty, plan.roll.dice.filter((_, i) => !rolled.has(i)));
}
