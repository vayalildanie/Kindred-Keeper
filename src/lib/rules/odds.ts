/**
 * The odds of a roll, counted exactly (never simulated): every die has ten equally likely faces, so the chance of each
 * outcome is a sum over the results. The outcome rules are the ones in `summarizeRoll` (dice.ts).
 */
import type { PoolPlan } from "./command";
import type { Die } from "./dice";

/** Chances from 0 to 1. `success` includes `critical` and `messy`; `failure` includes `bestial`. */
export interface Odds {
  success: number;
  critical: number;
  messy: number;
  failure: number;
  bestial: number;
}

/** Marks on a cell of the table: a Hunger 10 was rolled, a Hunger 1 was rolled. */
const HUNGER_TEN = 1;
const HUNGER_ONE = 2;

/** The odds of rolling `normal` and `hunger` dice beside the `kept` ones (a Willpower re-roll keeps some). */
export function chances(normal: number, hunger: number, difficulty: number, kept: readonly Die[] = []): Odds {
  const width = normal + hunger + kept.length + 1;
  /** One cell per (dice that won, how many of them are tens, marks). */
  const cell = (wins: number, tens: number, marks: number) => (wins * width + tens) * 4 + marks;

  let wins = 0;
  let tens = 0;
  let marks = 0;
  for (const d of kept) {
    if (d.value >= 6) wins++;
    if (d.value === 10) tens++;
    if (d.hunger && d.value === 10) marks |= HUNGER_TEN;
    if (d.hunger && d.value === 1) marks |= HUNGER_ONE;
  }
  let table = new Float64Array(width * width * 4);
  table[cell(wins, tens, marks)] = 1;

  const eachCell = (visit: (p: number, wins: number, tens: number, marks: number) => void) => {
    for (let w = 0; w < width; w++) {
      for (let t = 0; t <= w; t++) {
        for (let m = 0; m < 4; m++) {
          const p = table[cell(w, t, m)];
          if (p > 0) visit(p, w, t, m);
        }
      }
    }
  };

  for (let i = 0; i < normal + hunger; i++) {
    const isHunger = i >= normal;
    const next = new Float64Array(table.length);
    eachCell((p, w, t, m) => {
      if (isHunger) {
        next[cell(w, t, m | HUNGER_ONE)] += p * 0.1;
        next[cell(w, t, m)] += p * 0.4;
      } else {
        next[cell(w, t, m)] += p * 0.5;
      }
      next[cell(w + 1, t, m)] += p * 0.4;
      next[cell(w + 1, t + 1, isHunger ? m | HUNGER_TEN : m)] += p * 0.1;
    });
    table = next;
  }

  const odds: Odds = { success: 0, critical: 0, messy: 0, failure: 0, bestial: 0 };
  eachCell((p, w, t, m) => {
    if (w + Math.floor(t / 2) * 2 >= difficulty) {
      odds.success += p;
      if (t >= 2) odds[m & HUNGER_TEN ? "messy" : "critical"] += p;
    } else {
      odds.failure += p;
      if (m & HUNGER_ONE) odds.bestial += p;
    }
  });
  return odds;
}

/**
 * The odds of a planned roll; null without a difficulty or without dice. `hunger` is the character's Hunger now: an
 * inline Blood Surge rolls its Rouse check first (5 in 10 raises Hunger by 1), so both results count, half each.
 */
export function poolOdds(plan: PoolPlan, hunger: number): Odds | null {
  const { total, difficulty } = plan;
  if (!difficulty || total === 0) return null;
  const at = (hungerNow: number) => {
    const hungerDice = Math.min(hungerNow, total);
    return chances(total - hungerDice, hungerDice, difficulty);
  };
  const now = at(hunger);
  if (!plan.inlineSurge || hunger >= 5) return now;
  const risen = at(hunger + 1);
  return {
    success: (now.success + risen.success) / 2,
    critical: (now.critical + risen.critical) / 2,
    messy: (now.messy + risen.messy) / 2,
    failure: (now.failure + risen.failure) / 2,
    bestial: (now.bestial + risen.bestial) / 2,
  };
}

/** The odds as the pop-up writes them, out of 100; null for a part that can't happen. */
export interface OddsText {
  success: string;
  critical: string | null;
  messy: string | null;
  failure: string;
  bestial: string | null;
}

/** A chance that is neither impossible nor certain, so never "0/100" or "100/100". */
function outOf100(p: number): string {
  if (p <= 0.005) return "under 1/100";
  if (p >= 0.995) return "over 99/100";
  return `${Math.round(p * 100)}/100`;
}

/** What's left of 100, so the two rows always add up. */
function rest(success: string): string {
  if (success === "under 1/100") return "over 99/100";
  if (success === "over 99/100") return "under 1/100";
  return `${100 - parseInt(success, 10)}/100`;
}

export function oddsText(o: Odds): OddsText {
  // What can't happen is never counted, so it is exactly 0 however long the odds of the rest.
  const success = o.success === 0 ? "0/100" : o.failure === 0 ? "100/100" : outOf100(o.success);
  const failure = rest(success);
  /** A part never reads higher than its row: 12.5 rounds up, but the row may have been rounded down. */
  const part = (p: number, whole: number, row: string) => {
    if (p === 0) return null;
    if (p === whole) return row;
    const text = outOf100(p);
    return parseInt(text, 10) > parseInt(row, 10) ? row : text;
  };
  return {
    success,
    critical: part(o.critical, o.success, success),
    messy: part(o.messy, o.success, success),
    failure,
    bestial: part(o.bestial, o.failure, failure),
  };
}
