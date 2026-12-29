// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCommand, planPool } from "@/lib/rules/command";
import { runCommand } from "@/lib/rules/run-command";
import { setBloodPotency, setTracked } from "@/lib/sheet/edit";
import { openSheet, sample } from "../../support/samples";
import { SURGE, outcomeOf } from "../../support/v5-dice";

const MODIFIERS = ["diff 3", "specialty", "bs", "rouse 2"];
const subsets = MODIFIERS.reduce<string[][]>((all, m) => [...all, ...all.map((s) => [...s, m])], [[]]);
const orders = (xs: string[]): string[][] => (xs.length === 0 ? [[]] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest])));
const LINES = subsets.flatMap(orders);

const withEnemy = sample("marguerite").replace(/^flaws:.*$/m, (l) => `${l}\n  Enemy: 6`);
const base = openSheet(withEnemy);
const { attributes: a, skills: s } = base;

/** Pool, its dice before modifiers worked out by hand, and whether a specialty can join. */
const POOLS: [pool: string, dots: number, specialty: boolean][] = [
  ["performance", s.performance, true],
  ["cha, performance", a.charisma + s.performance, true],
  ["cha, persuasion, 2", a.charisma + s.persuasion + 2, true],
  ["resolve, enemy", a.resolve - 6, false],
  ["6", 6, false],
  ["dex, -9", a.dexterity - 9, false],
];

const atHunger = [0, 1, 2, 3, 4, 5].map((hunger) => {
  const text = setTracked(withEnemy, "hunger", hunger);
  return { hunger, text, sheet: openSheet(text) };
});
/** Hunger in the file, without opening the whole sheet for every case. */
const hungerIn = (text: string) => Number(/^\s*hunger:\s*(\d+)/m.exec(text)![1]);

describe("every set and order of modifiers", () => {
  it("covers 65 orders of 16 sets, and pools that need the 1-die floor", () => {
    expect(subsets).toHaveLength(16);
    expect(LINES).toHaveLength(65);
    expect(new Set(LINES.map((l) => l.join("+"))).size).toBe(65);
    expect(a.resolve - 6).toBeLessThan(1);
    expect(a.dexterity - 9).toBeLessThan(1);
  });

  it.each(POOLS)("(%s): dice, Hunger dice, preview, difficulty, reminder, outcome and file", (pool, dots, hasSpecialty) => {
    const wrong: string[] = [];
    for (const modifiers of LINES) {
      const line = `(${pool})${modifiers.length ? ` ${modifiers.join(" + ")}` : ""}`;
      const has = (m: string) => modifiers.includes(m);
      for (const { hunger, text, sheet } of atHunger) {
        for (const waiting of [0, 2]) {
          for (const face of [1, 5, 6, 10]) {
            const fail = (why: string) => wrong.push(`${line} · Hunger ${hunger} · waiting ${waiting} · all ${face}: ${why}`);
            const cmd = parseCommand(line, sheet)!;
            const res = runCommand(cmd, line, { text, sheet, lastRoll: null, rng: () => face, surge: waiting });
            const plan = planPool(line, sheet, waiting);
            if ((has("specialty") && !hasSpecialty) || (has("bs") && waiting > 0)) {
              if (res.entry.kind !== "error" || res.text !== undefined || plan !== null) fail("should be refused");
              continue;
            }
            const surge = has("bs") ? SURGE[sheet.bloodPotency] : waiting;
            const total = Math.max(1, dots + (has("specialty") ? 1 : 0)) + surge;
            const hungerAfter = has("bs") && face < 6 ? Math.min(5, hunger + 1) : hunger;
            const roll = res.entry.roll;
            if (!roll || !plan) {
              fail(res.entry.text);
              continue;
            }
            const hungerDice = roll.dice.filter((d) => d.hunger).length;
            if (roll.dice.length !== total) fail(`${roll.dice.length} dice, not ${total}`);
            if (hungerDice !== Math.min(hungerAfter, total)) fail(`${hungerDice} Hunger dice`);
            if (roll.dice.filter((d) => d.surge).length !== surge) fail("surge dice");
            if (plan.total !== total || plan.hunger !== Math.min(hunger, total) || plan.normal !== total - plan.hunger) fail("the preview differs");
            if (plan.surge !== surge || plan.difficulty !== (has("diff 3") ? 3 : null) || plan.rouse !== (has("rouse 2") ? 2 : 0)) fail("the preview's extras differ");
            if (roll.difficulty !== (has("diff 3") ? 3 : 0)) fail("difficulty");
            if (res.entry.text.includes("2 Rouse checks needed") !== has("rouse 2")) fail("reminder");
            if ((res.text === undefined ? hunger : hungerIn(res.text)) !== hungerAfter) fail("Hunger in the file");
            const want = outcomeOf(roll.dice, roll.difficulty);
            if (res.entry.summary?.successes !== want.successes || res.entry.summary?.label !== want.label) fail("outcome");
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("an inline Blood Surge adds dice by Blood Potency 0 to 10", () => {
    for (let potency = 0; potency <= 10; potency++) {
      const text = setBloodPotency(sample("marguerite").replace(/^generation:.*$/m, "generation:"), potency);
      const sheet = openSheet(text);
      const res = runCommand(parseCommand("(6) bs", sheet)!, "(6) bs", { text, sheet, lastRoll: null, rng: () => 6 });
      expect(res.entry.roll!.dice, `Blood Potency ${potency}`).toHaveLength(6 + SURGE[potency]);
      expect(planPool("(6) bs", sheet)!.total).toBe(6 + SURGE[potency]);
    }
  });
});
