import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HELP_LINES, parseCommand } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { applyDamage, applyHeal, runCommand } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";

const TEXT = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

function sheetOf(text: string) {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
function run(input: string, opts: { text?: string; lastRoll?: Roll | null; rng?: () => number } = {}) {
  const text = opts.text ?? TEXT;
  const sheet = sheetOf(text);
  const cmd = parseCommand(input, sheet)!;
  return runCommand(cmd, input, { text, sheet, lastRoll: opts.lastRoll ?? null, rng: opts.rng ?? seq(7) });
}

describe("runCommand", () => {
  it("a roll splits normal and Hunger dice and summarises", () => {
    const r = run("dex + stealth diff 3", { rng: seq(10, 10, 6, 2, 1) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(2);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(3);
    expect(r.entry.summary!.successes).toBe(5);
    expect(r.entry.summary!.outcome).toBe("critical");
    expect(r.entry.parts).toEqual(["Dexterity 3", "Stealth 2"]);
    expect(r.text).toBeUndefined();
  });

  it("wp reroll without a roll is an error and changes nothing", () => {
    const r = run("wp reroll");
    expect(r.entry).toMatchObject({ kind: "error", text: "Nothing to re-roll yet" });
    expect(r.text).toBeUndefined();
  });

  it("wp reroll re-rolls up to 3 failed normal dice and costs 1 superficial Willpower", () => {
    const first = run("dex + stealth", { rng: seq(2, 3, 9, 1, 1) });
    const r = run("wp reroll", { lastRoll: first.entry.roll!, rng: seq(8) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.rerolled).toBe(true);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value).sort()).toEqual([8, 8, 9]);
    expect(r.entry.roll!.dice.filter((d) => d.hunger).map((d) => d.value)).toEqual([1, 1]);
    expect(sheetOf(r.text!).tracking.willpower.superficial).toBe(2);
    expect(run("wp reroll", { lastRoll: r.entry.roll! }).entry.kind).toBe("error");
  });

  it("rouse: 1-5 raises Hunger, 6+ holds", () => {
    const up = run("rouse", { rng: seq(3) });
    expect(up.entry.rouse).toEqual({ dice: [3], hungerBefore: 2, hungerAfter: 3 });
    expect(sheetOf(up.text!).tracking.hunger).toBe(3);
    const hold = run("rouse", { rng: seq(8) });
    expect(hold.entry.rouse!.hungerAfter).toBe(2);
    expect(hold.text).toBeUndefined();
  });

  it("rouse at Hunger 5 warns of frenzy", () => {
    const at5 = TEXT.replace("  hunger: 2", "  hunger: 5");
    expect(run("rouse", { text: at5, rng: seq(2) }).entry.text).toMatch(/frenzy/i);
  });

  it("damage overflow (Review Focus 4)", () => {
    expect(applyDamage({ max: 5, superficial: 3, aggravated: 0, formula: 5 }, "superficial", 4)).toEqual({ superficial: 3, aggravated: 2 });
    expect(applyDamage({ max: 5, superficial: 3, aggravated: 0, formula: 5 }, "superficial", 9)).toEqual({ superficial: 0, aggravated: 5 });
    expect(applyDamage({ max: 5, superficial: 3, aggravated: 1, formula: 5 }, "aggravated", 2)).toEqual({ superficial: 2, aggravated: 3 });
    const r = run("dmg 9");
    expect(sheetOf(r.text!).tracking.health).toMatchObject({ superficial: 0, aggravated: 5 });
  });

  it("heal never goes below 0", () => {
    expect(applyHeal({ max: 5, superficial: 1, aggravated: 2, formula: 5 }, "superficial", 3)).toEqual({ superficial: 0, aggravated: 2 });
    expect(sheetOf(run("heal 2 agg").text!).tracking.health.aggravated).toBe(0);
  });

  it("hunger, feed, stain, humanity and xp change the text", () => {
    expect(sheetOf(run("hunger +2").text!).tracking.hunger).toBe(4);
    expect(sheetOf(run("feed").text!).tracking.hunger).toBe(1);
    expect(sheetOf(run("stain").text!).tracking.humanity.stains).toBe(2);
    expect(sheetOf(run("humanity 9").text!).tracking.humanity).toEqual({ rating: 9, stains: 1 });
    expect(sheetOf(run("xp +3").text!).tracking.experience.earned).toBe(18);
  });

  it("errors, help and clear", () => {
    expect(run("dex + hacking").entry).toMatchObject({ kind: "error", text: 'I don\'t know "hacking"' });
    expect(run("help").entry.lines).toEqual(HELP_LINES);
    expect(run("clear").clearLog).toBe(true);
  });
});
