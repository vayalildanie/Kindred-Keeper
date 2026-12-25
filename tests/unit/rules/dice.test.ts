import { describe, expect, it } from "vitest";
import { autoPicks, newRoll, normalIndexes, rerollNormal, rollD10, splitPool, summarizeRoll, type Die, type Rng, type Roll } from "@/lib/rules/dice";

function seq(...values: number[]): Rng {
  let i = 0;
  return () => {
    if (i >= values.length) throw new Error("seq exhausted");
    return values[i++];
  };
}

const roll = (dice: Die[], difficulty = 0, rerolled = false): Roll => ({ dice, difficulty, rerolled });
const reg = (value: number): Die => ({ value, hunger: false });
const hun = (value: number): Die => ({ value, hunger: true });

describe("rollD10", () => {
  it("returns integers 1-10", () => {
    for (let i = 0; i < 200; i++) {
      const v = rollD10();
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(10);
    }
  });
});

describe("newRoll", () => {
  it("draws regular then hunger and sorts", () => {
    const r = newRoll(5, 2, 0, seq(3, 7, 10, 1, 6));
    expect(r.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([10, 7, 3]);
    expect(r.dice.filter((d) => d.hunger).map((d) => d.value)).toEqual([6, 1]);
    expect(r.dice.slice(0, 3).every((d) => !d.hunger)).toBe(true);
    expect(r.rerolled).toBe(false);
    expect(r.difficulty).toBe(0);
  });
  it("clamps hunger to pool", () => {
    const r = newRoll(2, 4, 0, seq(5, 8));
    expect(r.dice).toHaveLength(2);
    expect(r.dice.every((d) => d.hunger)).toBe(true);
  });
  it("clamps negative and NaN to 0", () => {
    expect(newRoll(-3, 1, -2, seq()).dice).toEqual([]);
    expect(newRoll(NaN, NaN, NaN, seq()).dice).toEqual([]);
    expect(newRoll(2, NaN, NaN, seq(4, 5)).difficulty).toBe(0);
  });
});

describe("summarizeRoll", () => {
  it("critical win", () => {
    const s = summarizeRoll(roll([reg(10), reg(10), reg(6)], 3));
    expect(s.successes).toBe(5);
    expect(s.outcome).toBe("critical");
    expect(s.label).toBe("Critical Win");
  });
  it("messy critical", () => {
    const s = summarizeRoll(roll([reg(10), hun(10)], 2));
    expect(s.outcome).toBe("messy-critical");
    expect(s.label).toBe("Messy Critical");
  });
  it("success and failure", () => {
    expect(summarizeRoll(roll([reg(7), reg(8)], 2)).outcome).toBe("success");
    const f = summarizeRoll(roll([reg(7), reg(2)], 2));
    expect(f.outcome).toBe("failure");
    expect(f.label).toBe("Failure");
  });
  it("bestial failure with difficulty", () => {
    const s = summarizeRoll(roll([reg(7), hun(1)], 3));
    expect(s.successes).toBe(1);
    expect(s.outcome).toBe("bestial-failure");
    expect(s.label).toBe("Bestial Failure");
  });
  it("no difficulty labels", () => {
    expect(summarizeRoll(roll([reg(3), hun(1)])).label).toBe("Bestial Failure");
    const h = summarizeRoll(roll([reg(7), hun(1)]));
    expect(h.label).toBe("Hunger 1 rolled");
    expect(h.outcome).toBe("hunger-one");
    expect(summarizeRoll(roll([reg(10), reg(10)])).label).toBe("Critical");
    expect(summarizeRoll(roll([reg(10), hun(10)])).label).toBe("Messy Critical");
    const none = summarizeRoll(roll([reg(7)]));
    expect(none.label).toBe("");
    expect(none.outcome).toBeNull();
  });
});

describe("re-rolling normal dice (willpower)", () => {
  const start = roll([reg(9), reg(4), reg(2), reg(5), reg(3), hun(1), hun(10)], 2);
  it("normalIndexes lists the places of normal dice in display order", () => {
    expect(normalIndexes(roll([reg(9), hun(1), reg(2)]))).toEqual([0, 2]);
  });
  it("autoPicks takes the highest failed normal dice, at most 3 (v1.12)", () => {
    expect(autoPicks(start)).toEqual([4, 2, 5]);
  });
  it("autoPicks ignores successes and Hunger dice", () => {
    expect(autoPicks(roll([reg(7), reg(2), hun(1)]))).toEqual([2]);
    expect(autoPicks(roll([reg(7), hun(1)]))).toEqual([]);
  });
  it("rerollNormal changes only the picked normal dice and keeps their places", () => {
    const next = rerollNormal(start, [1, 3], seq(6, 8));
    expect(next.dice.map((d) => d.value)).toEqual([6, 4, 8, 5, 3, 1, 10]);
    expect(next.rerolled).toBe(true);
    expect(next.difficulty).toBe(2);
    expect(start.dice[0].value).toBe(9);
    expect(start.rerolled).toBe(false);
  });
  it("rerollNormal never touches Hunger dice", () => {
    const next = rerollNormal(start, autoPicks(start), seq(10, 10, 10));
    expect(next.dice.filter((d) => d.hunger).map((d) => d.value)).toEqual([1, 10]);
  });
});

describe("Blood Surge dice in a pool (v1.02)", () => {
  it("splitPool takes Hunger dice from the whole pool and marks normal dice first", () => {
    expect(splitPool(7, 2, 2)).toEqual({ normal: 5, hunger: 2, surgeNormal: 2, surgeHunger: 0 });
    expect(splitPool(5, 4, 2)).toEqual({ normal: 1, hunger: 4, surgeNormal: 1, surgeHunger: 1 });
    expect(splitPool(4, 4, 2)).toEqual({ normal: 0, hunger: 4, surgeNormal: 0, surgeHunger: 2 });
    expect(splitPool(5, 2, 0)).toEqual({ normal: 3, hunger: 2, surgeNormal: 0, surgeHunger: 0 });
  });
  it("newRoll orders plain normal, surge normal, plain Hunger, surge Hunger, each highest first", () => {
    const r = newRoll(6, 2, 0, seq(3, 5, 9, 7, 4, 6), 2);
    expect(r.dice.map((d) => [d.value, d.hunger, !!d.surge])).toEqual([
      [5, false, false],
      [3, false, false],
      [9, false, true],
      [7, false, true],
      [6, true, false],
      [4, true, false],
    ]);
  });
  it("surge marks spill onto Hunger dice only when normal dice run out", () => {
    const r = newRoll(5, 4, 0, seq(2, 8, 8, 8, 1), 2);
    expect(r.dice.map((d) => [d.hunger, !!d.surge])).toEqual([
      [false, true],
      [true, false],
      [true, false],
      [true, false],
      [true, true],
    ]);
  });
  it("normal dice, surge ones included, are numbered for willpower", () => {
    const r = newRoll(6, 2, 0, seq(3, 5, 9, 7, 4, 6), 2);
    expect(normalIndexes(r)).toEqual([0, 1, 2, 3]);
    expect(rerollNormal(r, [3], seq(1)).dice[2]).toEqual({ value: 1, hunger: false, surge: true });
  });
});
