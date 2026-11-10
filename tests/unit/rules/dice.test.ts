import { describe, expect, it } from "vitest";
import { newRoll, rerollWillpower, rollD10, summarizeRoll, type Die, type Rng, type Roll } from "@/lib/rules/dice";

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

describe("rerollWillpower", () => {
  it("rerolls only the three lowest regular dice once", () => {
    const start = roll([reg(9), reg(7), reg(4), reg(2), hun(1)], 2);
    const { roll: next, count } = rerollWillpower(start, seq(10, 10, 10));
    expect(count).toBe(3);
    expect(next.rerolled).toBe(true);
    expect(next.difficulty).toBe(2);
    expect(next.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([10, 10, 10, 9]);
    expect(next.dice.filter((d) => d.hunger).map((d) => d.value)).toEqual([1]);
    expect(start.rerolled).toBe(false);
    expect(summarizeRoll(next).canReroll).toBe(false);
    expect(summarizeRoll(start).canReroll).toBe(true);
  });
  it("all-hunger roll cannot reroll", () => {
    expect(summarizeRoll(roll([hun(5), hun(6)])).canReroll).toBe(false);
  });
});
