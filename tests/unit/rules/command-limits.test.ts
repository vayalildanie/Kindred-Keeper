// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCommand } from "@/lib/rules/command";
import { newRoll, type Roll } from "@/lib/rules/dice";
import { runCommand } from "@/lib/rules/run-command";
import { setBloodPotency } from "@/lib/sheet/edit";
import { openSheet, small } from "../../support/samples";
import { MEND } from "../../support/v5-dice";
import { damaged } from "../../support/v5-track";

/** Runs one command on Ana with these `tracking:` lines; dice land on `faces` in turn, then on 6. */
function run(line: string, tracking: string, { faces = [] as number[], potency = 1, lastRoll = null as Roll | null } = {}) {
  const text = potency === 1 ? small(tracking) : setBloodPotency(small(tracking), potency);
  const sheet = openSheet(text);
  let used = 0;
  const res = runCommand(parseCommand(line, sheet)!, line, { text, sheet, lastRoll, rng: () => faces[used++] ?? 6 });
  return { entry: res.entry, text: res.text, used, now: openSheet(res.text ?? text).tracking };
}
const refused = (r: ReturnType<typeof run>) => r.entry.kind === "error" && r.text === undefined;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const track = (name: string, superficial: number, aggravated: number) => `${name}: { max: 5, superficial: ${superficial}, aggravated: ${aggravated} }`;

describe("Hunger", () => {
  it("a Rouse die of 6 never raises it, a 5 always does, and it stops at 5", () => {
    for (const hunger of range(0, 5)) {
      for (const count of [1, 2, 3]) {
        const six = run(`rouse ${count}`, `hunger: ${hunger}`, { faces: [6, 6, 6] });
        expect([six.now.hunger, six.used, /frenzy/.test(six.entry.text)]).toEqual([hunger, count, false]);
        const five = run(`rouse ${count}`, `hunger: ${hunger}`, { faces: [5, 5, 5] });
        expect([five.now.hunger, five.used]).toEqual([Math.min(5, hunger + count), count]);
        expect(/frenzy/.test(five.entry.text), `Hunger ${hunger}, rouse ${count}`).toBe(hunger + count > 5);
      }
    }
    expect(refused(run("rouse 4", "hunger: 1"))).toBe(true);
  });

  it("hunger and feed stop at 0 and 5", () => {
    for (const hunger of range(0, 5)) {
      expect(run("hunger 9", `hunger: ${hunger}`).now.hunger).toBe(5);
      expect(run("hunger +9", `hunger: ${hunger}`).now.hunger).toBe(5);
      const lowered = run("hunger -9", `hunger: ${hunger}`);
      const fed = run("feed 9", `hunger: ${hunger}`);
      // The written number, not only the one read back: the reader would hide a -4 by reading it as 0.
      for (const r of [lowered, fed]) expect(r.text).toMatch(/^ {2}hunger: 0$/m);
      expect(run("hunger 9", `hunger: ${hunger}`).text).toMatch(/^ {2}hunger: 5$/m);
    }
  });
});

describe("Humanity and stains", () => {
  const written = (text: string | undefined) => {
    const m = /humanity:\s*\{ rating: (-?\d+), stains: (-?\d+) \}/.exec(text ?? "");
    return m && [Number(m[1]), Number(m[2])];
  };
  it("stain fills only the empty boxes, and never goes below 0", () => {
    for (const rating of range(0, 10)) {
      expect(written(run("stain 99", `humanity: { rating: ${rating}, stains: 0 }`).text)).toEqual([rating, 10 - rating]);
      expect(written(run("stain -9", `humanity: { rating: ${rating}, stains: ${Math.min(3, 10 - rating)} }`).text)).toEqual([rating, 0]);
    }
  });
  it("humanity drops exactly the stains that no longer fit", () => {
    for (const rating of range(0, 10)) expect(written(run(`humanity ${rating}`, "humanity: { rating: 5, stains: 3 }").text)).toEqual([rating, Math.min(3, 10 - rating)]);
    expect(written(run("humanity 99", "humanity: { rating: 5, stains: 3 }").text)).toEqual([10, 0]);
  });
  it("remorse rolls the empty boxes, at least 1 die, and costs 1 Humanity at most", () => {
    for (const rating of range(0, 9)) {
      for (const stains of range(1, 10 - rating)) {
        const dice = Math.max(1, 10 - rating - stains);
        const failed = run("remorse", `humanity: { rating: ${rating}, stains: ${stains} }`, { faces: Array(10).fill(5) });
        expect([failed.used, written(failed.text)], `Humanity ${rating}, ${stains} stains`).toEqual([dice, [rating === 0 ? 0 : rating - 1, 0]]);
        const passed = run("remorse", `humanity: { rating: ${rating}, stains: ${stains} }`, { faces: [...Array(dice - 1).fill(5), 6] });
        expect(written(passed.text)).toEqual([rating, 0]);
      }
    }
    expect(refused(run("remorse", "humanity: { rating: 7, stains: 0 }"))).toBe(true);
  });
});

describe("healing", () => {
  it("mend heals by Blood Potency, and rolls no die once nothing is left", () => {
    for (const potency of range(0, 10)) {
      for (const count of [1, 2, 3]) {
        for (const superficial of range(1, 5)) {
          const r = run(`mend ${count}`, `hunger: 1\n${track("health", superficial, 0)}`, { potency });
          const needed = Math.min(count, Math.ceil(superficial / MEND[potency]));
          expect([r.now.health.superficial, r.used], `BP ${potency}, mend ${count}, ${superficial}`).toEqual([Math.max(0, superficial - needed * MEND[potency]), needed]);
        }
      }
    }
    expect(refused(run("mend", track("health", 0, 2)))).toBe(true);
    expect(refused(run("mend 4", track("health", 3, 0)))).toBe(true);
  });
  it("mend agg and rest agg take exactly 1 aggravated", () => {
    const mended = run("mend agg", `hunger: 1\n${track("health", 2, 3)}`, { faces: [5, 6, 5] });
    expect([mended.now.health.superficial, mended.now.health.aggravated, mended.now.hunger, mended.used]).toEqual([2, 2, 3, 3]);
    const rested = run("rest agg", track("willpower", 2, 3));
    expect([rested.now.willpower.superficial, rested.now.willpower.aggravated, rested.used]).toEqual([2, 2, 0]);
    expect(refused(run("mend agg", track("health", 2, 0)))).toBe(true);
    expect(refused(run("rest agg", track("willpower", 2, 0)))).toBe(true);
  });
  it("rest recovers the higher of Composure (2) or Resolve (3), or the number given, up to the damage", () => {
    for (const superficial of range(1, 5)) {
      const left = (line: string) => run(line, track("willpower", superficial, 0)).now.willpower.superficial;
      expect([left("rest"), left("rest 1"), left("rest 99")]).toEqual([Math.max(0, superficial - 3), superficial - 1, 0]);
    }
    expect(refused(run("rest", track("willpower", 0, 1)))).toBe(true);
    expect(refused(run("rest 0", track("willpower", 1, 0)))).toBe(true);
  });
});

describe("damage", () => {
  it.each(["health", "willpower"] as const)("%s, both kinds, 1 to 7 points on every starting damage", (name) => {
    const wrong: string[] = [];
    for (const superficial of range(0, 5)) {
      for (const aggravated of range(0, 5 - superficial)) {
        for (const type of ["superficial", "aggravated"] as const) {
          for (const amount of range(1, 7)) {
            const line = `dmg ${amount}${type === "aggravated" ? " agg" : ""}${name === "willpower" ? " wp" : ""}`;
            const got = run(line, track(name, superficial, aggravated));
            const want = damaged(5, superficial, aggravated, type, amount);
            if (got.now[name].superficial !== want.superficial || got.now[name].aggravated !== want.aggravated) wrong.push(`${superficial}/${aggravated} ${line}`);
            // The numbers in the file too: the reader would hide more damage than boxes.
            if (got.text !== undefined && !got.text.includes(track(name, want.superficial, want.aggravated))) wrong.push(`${superficial}/${aggravated} ${line}, in the file`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe("Willpower re-roll", () => {
  const last = newRoll(5, 2, 3, () => 3);
  it("costs 1 superficial at every damage, and is refused when every box is damaged", () => {
    for (const superficial of range(0, 5)) {
      for (const aggravated of range(0, 5 - superficial)) {
        const r = run("willpower", track("willpower", superficial, aggravated), { lastRoll: last });
        if (superficial + aggravated === 5) expect(refused(r)).toBe(true);
        else expect(r.now.willpower).toMatchObject(damaged(5, superficial, aggravated, "superficial", 1));
      }
    }
  });
  it("re-rolls normal dice only, at most 3, and once per roll", () => {
    const r = run("willpower", "", { lastRoll: last });
    expect(r.entry.roll!.dice.map((d) => [d.value, d.hunger])).toEqual([[6, false], [6, false], [6, false], [3, true], [3, true]]);
    expect(refused(run("willpower 4", "", { lastRoll: last }))).toBe(true);
    expect(refused(run("willpower 1 2 3 1", "", { lastRoll: last }))).toBe(true);
    expect(refused(run("willpower 1 1", "", { lastRoll: last }))).toBe(true);
    expect(refused(run("willpower", "", { lastRoll: r.entry.roll! }))).toBe(true);
    expect(refused(run("willpower", ""))).toBe(true);
    const many = run("willpower", "", { lastRoll: newRoll(9, 0, 0, () => 2) });
    expect(many.entry.roll!.dice.filter((d) => d.value === 6)).toHaveLength(3);
  });
});

it("xp adds up to 100 at a time", () => {
  const xp = "experience: { earned: 7, spent: 0 }";
  expect(run("xp +100", xp).now.experience).toEqual({ earned: 107, spent: 0 });
  expect(run("xp 3", xp).now.experience).toEqual({ earned: 10, spent: 0 });
  expect(refused(run("xp +101", xp))).toBe(true);
});
