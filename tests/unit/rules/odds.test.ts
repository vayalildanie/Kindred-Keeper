import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planPool } from "@/lib/rules/command";
import { summarizeRoll, type Die } from "@/lib/rules/dice";
import { chances, oddsText, poolOdds, type Odds } from "@/lib/rules/odds";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

const n = (value: number): Die => ({ value, hunger: false });
const h = (value: number): Die => ({ value, hunger: true });

const FIELDS = ["success", "critical", "messy", "failure", "bestial"] as const;
function expectOdds(actual: Odds | null, expected: Odds) {
  expect(actual).not.toBeNull();
  for (const f of FIELDS) expect(actual![f], f).toBeCloseTo(expected[f], 10);
}

describe("chances: exact odds, counted and never simulated (v1.12)", () => {
  it("3 normal and 2 Hunger dice at difficulty 3", () => {
    expectOdds(chances(3, 2, 3), { success: 0.5125, critical: 0.02268, messy: 0.05878, failure: 0.4875, bestial: 0.1259 });
  });

  it("kept dice count as they lie, a kept Hunger 1 included", () => {
    const o = chances(2, 0, 3, [n(8), h(6), h(1)]);
    expectOdds(o, { success: 0.75, critical: 0.01, messy: 0, failure: 0.25, bestial: 0.25 });
    expect(o.messy).toBe(0);
  });

  it("a kept Hunger 10 makes a re-rolled critical messy", () => {
    expectOdds(chances(1, 0, 2, [h(10)]), { success: 0.5, critical: 0, messy: 0.1, failure: 0.5, bestial: 0 });
  });

  it.each([1, 2, 4, 5])("agrees with summarizeRoll on every result of 2 normal and 2 Hunger dice at difficulty %i", (difficulty) => {
    const tally: Record<string, number> = {};
    for (let i = 0; i < 10_000; i++) {
      const face = (place: number) => (Math.floor(i / place) % 10) + 1;
      const outcome = summarizeRoll({ dice: [n(face(1)), n(face(10)), h(face(100)), h(face(1000))], difficulty, rerolled: false }).outcome!;
      tally[outcome] = (tally[outcome] ?? 0) + 1;
    }
    const of = (k: string) => (tally[k] ?? 0) / 10_000;
    expectOdds(chances(2, 2, difficulty), {
      success: of("success") + of("critical") + of("messy-critical"),
      critical: of("critical"),
      messy: of("messy-critical"),
      failure: of("failure") + of("bestial-failure"),
      bestial: of("bestial-failure"),
    });
  });

  it("35 dice take under 50 ms", () => {
    const start = performance.now();
    const o = chances(30, 5, 5);
    expect(performance.now() - start).toBeLessThan(50);
    expect(o.success + o.failure).toBeCloseTo(1, 10);
  });
});

describe("poolOdds: the odds of a planned roll", () => {
  const TEXT = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");
  const sheetAt = (hunger: number): Sheet => {
    const r = readSheet(TEXT);
    if (!r.ok) throw new Error(r.error.message);
    return { ...r.sheet, tracking: { ...r.sheet.tracking, hunger } };
  };
  const odds = (line: string, hunger = 2, surge = 0) => poolOdds(planPool(line, sheetAt(hunger), surge)!, hunger);
  const half = (a: Odds, b: Odds) => Object.fromEntries(FIELDS.map((f) => [f, (a[f] + b[f]) / 2])) as unknown as Odds;

  it.each(["(dex, stealth)", "(dex, stealth) diff 0", "() diff 2"])("%s has none", (line) => expect(odds(line)).toBeNull());

  it("uses the plan's normal and Hunger dice", () => {
    expectOdds(odds("(dex, stealth) diff 3"), chances(3, 2, 3));
    expectOdds(odds("(dex, stealth) diff 3", 0), chances(5, 0, 3));
    expectOdds(odds("(1) diff 1", 5), chances(0, 1, 1));
  });

  it("inline bs counts both results of its Rouse check, half each", () => {
    expectOdds(odds("(dex, stealth) bs + diff 3"), half(chances(5, 2, 3), chances(4, 3, 3)));
  });

  it("inline bs at Hunger 5 can't raise Hunger", () => {
    expectOdds(odds("(dex, stealth) bs + diff 3", 5), chances(2, 5, 3));
  });

  it("a Blood Surge already waiting is counted with Hunger as it is", () => {
    expectOdds(odds("(dex, stealth) diff 3", 2, 2), chances(5, 2, 3));
  });
});

describe("oddsText: out of 100", () => {
  const o = (x: Partial<Odds>): Odds => ({ success: 0, critical: 0, messy: 0, failure: 0, bestial: 0, ...x });

  it.each<[string, Odds, ReturnType<typeof oddsText>]>([
    ["a roll", chances(3, 2, 3), { success: "51/100", critical: "2/100", messy: "6/100", failure: "49/100", bestial: "13/100" }],
    ["a sure success", o({ success: 1 }), { success: "100/100", critical: null, messy: null, failure: "0/100", bestial: null }],
    ["a sure failure", o({ failure: 1, bestial: 0.4 }), { success: "0/100", critical: null, messy: null, failure: "100/100", bestial: "40/100" }],
    ["nearly sure", o({ success: 0.996, failure: 0.004, bestial: 0.004 }), { success: "over 99/100", critical: null, messy: null, failure: "under 1/100", bestial: "under 1/100" }],
    ["nearly hopeless", o({ success: 0.004, critical: 0.001, failure: 0.996 }), { success: "under 1/100", critical: "under 1/100", messy: null, failure: "over 99/100", bestial: null }],
    ["a part never above its row", o({ success: 0.875, failure: 0.125, bestial: 0.125 }), { success: "88/100", critical: null, messy: null, failure: "12/100", bestial: "12/100" }],
  ])("%s", (_, odds, text) => expect(oddsText(odds)).toEqual(text));

  it("0/100 and 100/100 mean exactly that, however long the odds (final review)", () => {
    expect(oddsText(chances(30, 0, 1))).toMatchObject({ success: "over 99/100", failure: "under 1/100", bestial: null });
    expect(oddsText(chances(28, 2, 1))).toMatchObject({ success: "over 99/100", failure: "under 1/100", bestial: "under 1/100" });
    expect(oddsText(chances(10, 0, 20))).toMatchObject({ success: "under 1/100", critical: "under 1/100", messy: null, failure: "over 99/100" });
    expect(oddsText(chances(10, 0, 21))).toMatchObject({ success: "0/100", critical: null, failure: "100/100" });
    // Certain whatever the re-rolled dice show: two kept tens, and a kept Hunger 1 that can't be made good.
    expect(oddsText(chances(3, 0, 2, [n(10), n(10)]))).toMatchObject({ success: "100/100", critical: "100/100", failure: "0/100" });
    expect(oddsText(chances(3, 0, 9, [h(1)]))).toMatchObject({ success: "0/100", failure: "100/100", bestial: "100/100" });
  });

  it("success and failure add up to 100, and nothing possible reads 0/100", () => {
    for (let normal = 0; normal <= 8; normal++)
      for (let hunger = 0; hunger <= 5; hunger++)
        for (let difficulty = 1; difficulty <= 8; difficulty++) {
          if (normal + hunger === 0) continue;
          const odds = chances(normal, hunger, difficulty);
          const t = oddsText(odds);
          const where = `${normal} normal, ${hunger} Hunger, diff ${difficulty}: ${JSON.stringify(t)}`;
          const num = (s: string) => Number(/(\d+)\/100/.exec(s)![1]);
          expect(num(t.success) + num(t.failure), where).toBe(100);
          if (odds.success > 0) expect(t.success, where).not.toBe("0/100");
          if (odds.failure > 0) expect(t.failure, where).not.toBe("0/100");
          if (t.bestial) expect(num(t.bestial), where).toBeLessThanOrEqual(num(t.failure));
        }
  });
});
