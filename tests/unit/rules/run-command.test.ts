import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HELP_LINES, parseCommand } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { applyDamage, applyHeal, runCommand } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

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
function run(input: string, opts: { text?: string; sheet?: Sheet; lastRoll?: Roll | null; rng?: () => number; surge?: number } = {}) {
  const text = opts.text ?? TEXT;
  const sheet = opts.sheet ?? sheetOf(text);
  const cmd = parseCommand(input, sheet)!;
  return runCommand(cmd, input, { text, sheet, lastRoll: opts.lastRoll ?? null, rng: opts.rng ?? seq(7), surge: opts.surge });
}

describe("runCommand", () => {
  it("a roll splits normal and Hunger dice and summarises", () => {
    const r = run("(dex, stealth) diff 3", { rng: seq(10, 10, 6, 2, 1) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(2);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(3);
    expect(r.entry.summary!.successes).toBe(5);
    expect(r.entry.summary!.outcome).toBe("critical");
    expect(r.entry.parts).toEqual(["Dexterity 3", "Stealth 2"]);
    expect(r.text).toBeUndefined();
  });

  it("willpower without a roll: Nothing to re-roll yet, nothing marked", () => {
    const r = run("willpower");
    expect(r.entry).toMatchObject({ kind: "error", text: "Nothing to re-roll yet" });
    expect(r.text).toBeUndefined();
  });

  it("willpower re-rolls the lowest failed normal dice in place and marks 1 superficial Willpower", () => {
    const first = run("(dex, stealth)", { rng: seq(2, 3, 9, 1, 1) });
    const r = run("willpower", { lastRoll: first.entry.roll!, rng: seq(8) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.rerolled).toBe(true);
    // newRoll sorts the normal dice to [9, 3, 2]; the failed 3 and 2 become 8 in place
    expect(r.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([9, 8, 8]);
    expect(r.entry.roll!.dice.filter((d) => d.hunger).map((d) => d.value)).toEqual([1, 1]);
    expect(r.entry.text).toMatch(/^Willpower re-roll\. /);
    expect(sheetOf(r.text!).tracking.willpower.superficial).toBe(2);
  });

  it("willpower 1 re-rolls die 1 even though it succeeded", () => {
    const first = run("(dex, stealth)", { rng: seq(2, 3, 9, 1, 1) });
    const r = run("willpower 1", { lastRoll: first.entry.roll!, rng: seq(4) });
    expect(r.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([4, 3, 2]);
  });

  it("a second willpower on the same roll is refused", () => {
    const first = run("(dex, stealth)", { rng: seq(2, 3, 9, 1, 1) });
    const r = run("willpower", { lastRoll: first.entry.roll!, rng: seq(8) });
    const again = run("willpower", { text: r.text!, lastRoll: r.entry.roll! });
    expect(again.entry).toMatchObject({ kind: "error", text: "That roll already used its Willpower re-roll" });
    expect(again.text).toBeUndefined();
  });

  const IMPAIRED = TEXT.replace("willpower: { max: 5, superficial: 1, aggravated: 0 }", "willpower: { max: 5, superficial: 3, aggravated: 2 }");

  it("Impaired: every Willpower box damaged, so nothing is rolled or marked", () => {
    const first = run("(dex, stealth)", { text: IMPAIRED, rng: seq(2, 3, 9, 1, 1) });
    const r = run("willpower", { text: IMPAIRED, lastRoll: first.entry.roll! });
    expect(r.entry).toMatchObject({ kind: "error", text: "Impaired: no undamaged Willpower to spend" });
    expect(r.text).toBeUndefined();
  });

  it("Impaired is checked before choosing dice", () => {
    const first = run("(dex, stealth)", { text: IMPAIRED, rng: seq(9, 9, 9, 9, 9) });
    expect(run("willpower", { text: IMPAIRED, lastRoll: first.entry.roll! }).entry.text).toBe("Impaired: no undamaged Willpower to spend");
  });

  it("no failed normal dice: says to pick dice by number", () => {
    const first = run("(dex, stealth)", { rng: seq(9, 8, 7, 1, 1) });
    const r = run("willpower", { lastRoll: first.entry.roll! });
    expect(r.entry).toMatchObject({ kind: "error", text: "No failed normal dice. Pick dice by number, e.g. willpower 1 2" });
    expect(r.text).toBeUndefined();
  });

  it("an all-Hunger roll has no normal dice to re-roll, picked or automatic", () => {
    const first = run("(2)", { rng: seq(3, 4) });
    expect(first.entry.roll!.dice.every((d) => d.hunger)).toBe(true);
    const r = run("willpower 1", { lastRoll: first.entry.roll! });
    expect(r.entry).toMatchObject({ kind: "error", text: "That roll has no normal dice to re-roll" });
    expect(r.text).toBeUndefined();
    expect(run("willpower", { lastRoll: first.entry.roll! }).entry.text).toBe("That roll has no normal dice to re-roll");
  });

  it.each([
    ["willpower 0", "There is no normal die 0"],
    ["willpower 9", "There is no normal die 9"],
    ["willpower 1 1", "Die 1 is picked twice"],
  ])("%s is refused and nothing is marked", (input, message) => {
    const first = run("(dex, stealth)", { rng: seq(2, 3, 9, 1, 1) });
    const r = run(input, { lastRoll: first.entry.roll! });
    expect(r.entry).toMatchObject({ kind: "error", text: message });
    expect(r.text).toBeUndefined();
  });

  it("a roll uses as many Hunger dice as the character's Hunger, capped at the pool", () => {
    const hungerOf = (n: number) => TEXT.replace(/^(\s*)hunger: \d+/m, `$1hunger: ${n}`);
    const count = (text: string, input: string) => {
      const dice = run(input, { text, rng: seq(7) }).entry.roll!.dice;
      return [dice.filter((d) => !d.hunger).length, dice.filter((d) => d.hunger).length];
    };
    expect(sheetOf(hungerOf(4)).tracking.hunger).toBe(4);
    expect(count(hungerOf(4), "(dex, stealth)")).toEqual([1, 4]);
    expect(count(hungerOf(4), "(3)")).toEqual([0, 3]);
    expect(count(hungerOf(0), "(dex, stealth)")).toEqual([5, 0]);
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

  it("errors, help, clear, undo, redo, and reroll", () => {
    expect(run("(dex, hacking)").entry).toMatchObject({ kind: "error", text: 'I don\'t know "hacking"' });
    expect(run("dex + stealth").entry).toMatchObject({ kind: "error", text: "Put dice pools in parentheses, e.g. (dex, stealth)" });
    expect(run("help").entry.lines).toEqual(HELP_LINES);
    expect(run("clear").clearLog).toBe(true);
    expect(run("undo").entry).toMatchObject({ kind: "error", text: '"undo" works from the command line' });
    expect(run("redo").entry).toMatchObject({ kind: "error", text: '"redo" works from the command line' });
    expect(run("reroll").entry).toMatchObject({ kind: "error", text: '"reroll" works from the command line' });
  });
});

describe("specialty + Hunger + Willpower execution (Review Focus 4)", () => {
  const SPEC_TEXT = TEXT.replace(
    "specialties:\n  performance: [Singing]\n  persuasion: [Seduction]",
    "specialties:\n  persuasion: [Art buyers]\n  etiquette: [Elysium]",
  );

  it("rolls 8 dice (6 normal, 2 Hunger) on Marguerite and names the specialty part", () => {
    const r = run("(cha, persuasion) specialty", { text: SPEC_TEXT, rng: seq(9, 8, 7, 6, 5, 2, 10, 4) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.dice).toHaveLength(8);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(6);
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(2);
    expect(r.entry.parts).toEqual(["Charisma 4", "Persuasion 3", "Specialty (Art buyers) +1"]);
  });

  it("at Hunger 8, all 8 dice are Hunger dice", () => {
    const base = sheetOf(SPEC_TEXT);
    const highHunger: Sheet = { ...base, tracking: { ...base.tracking, hunger: 8 } };
    const r = run("(cha, persuasion) specialty", { text: SPEC_TEXT, sheet: highHunger, rng: seq(7) });
    expect(r.entry.roll!.dice).toHaveLength(8);
    expect(r.entry.roll!.dice.every((d) => d.hunger)).toBe(true);
    expect(run("willpower", { text: SPEC_TEXT, sheet: highHunger, lastRoll: r.entry.roll! }).entry).toMatchObject({
      kind: "error",
      text: "That roll has no normal dice to re-roll",
    });
  });

  it("willpower re-rolls failed normal dice including die #6 cleanly", () => {
    const first = run("(cha, persuasion) specialty", { text: SPEC_TEXT, rng: seq(2, 5, 6, 7, 8, 9, 4, 3) });
    expect(first.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([9, 8, 7, 6, 5, 2]);
    const auto = run("willpower", { text: SPEC_TEXT, lastRoll: first.entry.roll!, rng: seq(10, 7) });
    expect(auto.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([9, 8, 7, 6, 7, 10]);
    expect(sheetOf(auto.text!).tracking.willpower.superficial).toBe(2);

    const picked6 = run("willpower 6", { text: SPEC_TEXT, lastRoll: first.entry.roll!, rng: seq(8) });
    expect(picked6.entry.roll!.dice.filter((d) => !d.hunger).map((d) => d.value)).toEqual([9, 8, 7, 6, 5, 8]);
  });
});

describe("bloodsurge (v1.02) & inline bs (v1.07)", () => {
  // The fixture has Blood Potency 1 (surge +2) and Hunger 2.
  const noDice = () => {
    throw new Error("no die should be rolled");
  };

  it("a Rouse die of 1-5 raises Hunger and leaves the surge waiting", () => {
    const r = run("bloodsurge", { rng: seq(3) });
    expect(r.entry).toMatchObject({ kind: "rouse", surge: 2, rouse: { dice: [3], hungerBefore: 2, hungerAfter: 3 } });
    expect(r.entry.text).toBe("Blood Surge: rolled 3. Hunger rises to 3. +2 dice on your next roll");
    expect(sheetOf(r.text!).tracking.hunger).toBe(3);
  });
  it("a Rouse die of 6+ holds Hunger and changes nothing in the file", () => {
    const r = run("bloodsurge", { rng: seq(8) });
    expect(r.entry.text).toBe("Blood Surge: rolled 8. Hunger holds at 2. +2 dice on your next roll");
    expect(r.entry.surge).toBe(2);
    expect(r.text).toBeUndefined();
  });
  it("at Hunger 5 a failed Rouse die warns of frenzy and the surge still waits", () => {
    const text = TEXT.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5");
    const r = run("bloodsurge", { text, rng: seq(2) });
    expect(r.entry.text).toBe("Blood Surge: rolled 2. Hunger 5: frenzy risk. +2 dice on your next roll");
    expect(r.entry.surge).toBe(2);
    expect(r.text).toBeUndefined();
  });
  it("the surge size follows Blood Potency", () => {
    const text = TEXT.replace(/^blood_potency: \d+/m, "blood_potency: 5");
    expect(run("bloodsurge", { text, rng: seq(8) }).entry.surge).toBe(4);
  });
  it("a second surge while one waits is refused and rolls nothing", () => {
    const r = run("bloodsurge", { surge: 2, rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "Blood Surge is already waiting" });
    expect(r.text).toBeUndefined();
  });
  it("a roll with a waiting surge adds the surge dice and names them in the pool", () => {
    const r = run("(dex, stealth)", { surge: 2, rng: seq(7) });
    expect(r.entry.roll!.dice).toHaveLength(7);
    expect(r.entry.parts).toEqual(["Dexterity 3", "Stealth 2", "Blood Surge 2"]);
  });

  it("inline bs: Rouse die 1-5 raises Hunger first, then rolls surged pool at new Hunger in one receipt", () => {
    const r = run("(dex, stealth) bs + diff 2", { rng: seq(3, 9, 8, 7, 6, 5, 4, 2) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.rouse).toEqual({ dice: [3], hungerBefore: 2, hungerAfter: 3 });
    expect(r.entry.roll!.dice).toHaveLength(7);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(4);
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(3);
    expect(r.entry.roll!.dice.filter((d) => d.surge)).toHaveLength(2);
    expect(r.entry.parts).toEqual(["Dexterity 3", "Stealth 2", "Blood Surge 2"]);
    expect(r.entry.text).toMatch(/^Blood Surge Rouse: rolled 3 \(Hunger rises to 3\)\. /);
    expect(r.entry.text).toBe("Blood Surge Rouse: rolled 3 (Hunger rises to 3). Success: 4 successes vs 2");
    expect(r.entry.surge).toBeUndefined();
    expect(sheetOf(r.text!).tracking.hunger).toBe(3);
  });

  it("inline bs: Rouse die 6+ holds Hunger and leaves file text unchanged", () => {
    const r = run("(dex, stealth) bs + diff 2", { rng: seq(8, 9, 8, 7, 6, 5, 4, 2) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.rouse).toEqual({ dice: [8], hungerBefore: 2, hungerAfter: 2 });
    expect(r.entry.roll!.dice).toHaveLength(7);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(5);
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(2);
    expect(r.entry.roll!.dice.filter((d) => d.surge)).toHaveLength(2);
    expect(r.entry.text).toMatch(/^Blood Surge Rouse: rolled 8 \(Hunger holds at 2\)\. /);
    expect(r.text).toBeUndefined();
  });

  it("inline bs: at Hunger 5 with Rouse die 2 warns of frenzy risk, keeps Hunger 5, and still adds surge dice", () => {
    const at5 = TEXT.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5");
    const r = run("(dex, stealth) bs + diff 2", { text: at5, rng: seq(2, 9, 8, 7, 6, 5, 4, 2) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.rouse).toEqual({ dice: [2], hungerBefore: 5, hungerAfter: 5 });
    expect(r.entry.roll!.dice).toHaveLength(7);
    expect(r.entry.roll!.dice.filter((d) => !d.hunger)).toHaveLength(2);
    expect(r.entry.roll!.dice.filter((d) => d.hunger)).toHaveLength(5);
    expect(r.entry.roll!.dice.filter((d) => d.surge)).toHaveLength(2);
    expect(r.entry.text).toMatch(/^Blood Surge Rouse: rolled 2 \(Hunger 5: frenzy risk\)\. /);
    expect(r.text).toBeUndefined();
  });

  it("inline bs combined with + rouse appends the Rouse reminder after the roll text", () => {
    const r = run("(dex, stealth) bs + rouse", { rng: seq(8, 7) });
    expect(r.entry.text).toMatch(/^Blood Surge Rouse: rolled 8 \(Hunger holds at 2\)\. .+\. Rouse check needed: type rouse$/);
  });

  it("inline bs while a standalone Blood Surge is already waiting is refused without rolling (Review Focus 2)", () => {
    const r = run("(dex, stealth) bs", { surge: 2, rng: noDice });
    expect(r.entry).toEqual({
      input: "(dex, stealth) bs",
      kind: "error",
      text: "Blood Surge is already waiting — roll without bs to use it",
    });
    expect(r.text).toBeUndefined();
  });
});

describe("mend and rest (v1.02)", () => {
  // The fixture: Blood Potency 1 (mend 1), Hunger 2, Health 5 with 1 superficial, Composure 3, Resolve 2, Willpower 1 superficial.
  const withHealth = (sup: number, agg = 0, text = TEXT) =>
    text.replace("health:    { max: 5, superficial: 1, aggravated: 0 }", `health:    { max: 5, superficial: ${sup}, aggravated: ${agg} }`);
  const withWillpower = (sup: number, text = TEXT) =>
    text.replace("willpower: { max: 5, superficial: 1, aggravated: 0 }", `willpower: { max: 5, superficial: ${sup}, aggravated: 0 }`);
  const noDice = () => {
    throw new Error("no die should be rolled");
  };

  it("mend: a Rouse die of 1-5 raises Hunger, and superficial Health heals by the mend amount", () => {
    const r = run("mend", { rng: seq(3) });
    expect(r.entry.text).toBe("Mend: rolled 3. Hunger rises to 3. Health: 0 superficial left (healed 1)");
    expect(r.entry.rouse).toEqual({ dice: [3], hungerBefore: 2, hungerAfter: 3 });
    expect(sheetOf(r.text!).tracking.hunger).toBe(3);
    expect(sheetOf(r.text!).tracking.health).toMatchObject({ superficial: 0, aggravated: 0 });
  });

  it("mend 2 rolls one die per mend and names them all", () => {
    const r = run("mend 2", { text: withHealth(3), rng: seq(3, 8) });
    expect(r.entry.text).toBe("Mend: rolled 3, 8. Hunger rises to 3. Health: 1 superficial left (healed 2)");
  });

  it("mend 3 stops rolling once the superficial damage is gone, and leaves aggravated damage alone", () => {
    const r = run("mend 3", { text: withHealth(2, 1), rng: seq(9) });
    expect(r.entry.rouse!.dice).toEqual([9, 9]);
    expect(sheetOf(r.text!).tracking.health).toMatchObject({ superficial: 0, aggravated: 1 });
  });

  it("mend heals by Blood Potency", () => {
    const text = withHealth(4).replace(/^blood_potency: \d+/m, "blood_potency: 4");
    expect(sheetOf(run("mend", { text, rng: seq(8) }).text!).tracking.health.superficial).toBe(1);
  });

  it("mend with only aggravated damage rolls nothing and changes nothing", () => {
    const r = run("mend", { text: withHealth(0, 2), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "No superficial Health damage to mend" });
    expect(r.text).toBeUndefined();
  });

  it("at Hunger 5 mend warns of frenzy and still heals", () => {
    const text = TEXT.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5");
    const r = run("mend", { text, rng: seq(2) });
    expect(r.entry.text).toBe("Mend: rolled 2. Hunger 5: frenzy risk. Health: 0 superficial left (healed 1)");
    expect(sheetOf(r.text!).tracking.hunger).toBe(5);
  });

  it("rest recovers by the higher of Composure and Resolve, up to the damage there is", () => {
    const r = run("rest", { text: withWillpower(4), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "set", text: "Rest: Willpower recovers 3 (Composure 3). 1 superficial left" });
    expect(sheetOf(r.text!).tracking.willpower.superficial).toBe(1);
    expect(run("rest", { rng: noDice }).entry.text).toBe("Rest: Willpower recovers 1 (Composure 3). 0 superficial left");
  });

  it("rest names Composure when Composure and Resolve tie", () => {
    const text = withWillpower(4).replace(/^(\s*)resolve: \d+/m, "$1resolve: 3");
    expect(run("rest", { text, rng: noDice }).entry.text).toBe("Rest: Willpower recovers 3 (Composure 3). 1 superficial left");
  });

  it("rest N recovers N, never more than the damage", () => {
    expect(run("rest 2", { text: withWillpower(3), rng: noDice }).entry.text).toBe("Rest: Willpower recovers 2 (your number). 1 superficial left");
    expect(run("rest 9", { rng: noDice }).entry.text).toBe("Rest: Willpower recovers 1 (your number). 0 superficial left");
  });

  const withAggWillpower = (sup: number, agg: number) =>
    TEXT.replace("willpower: { max: 5, superficial: 1, aggravated: 0 }", `willpower: { max: 5, superficial: ${sup}, aggravated: ${agg} }`);

  it("mend agg rolls 3 Rouse dice and heals 1 aggravated Health, leaving superficial damage alone", () => {
    const r = run("mend agg", { text: withHealth(1, 2), rng: seq(3, 8, 4) });
    expect(r.entry.kind).toBe("rouse");
    expect(r.entry.text).toBe("Mend aggravated: rolled 3, 8, 4. Hunger rises to 4. Health: 1 aggravated left (healed 1)");
    expect(r.entry.rouse).toEqual({ dice: [3, 8, 4], hungerBefore: 2, hungerAfter: 4 });
    expect(sheetOf(r.text!).tracking.health).toMatchObject({ superficial: 1, aggravated: 1 });
    expect(sheetOf(r.text!).tracking.hunger).toBe(4);
  });

  it("mend agg with no aggravated Health damage rolls nothing and changes nothing", () => {
    const r = run("mend agg", { text: withHealth(3, 0), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "No aggravated Health damage to mend" });
    expect(r.text).toBeUndefined();
  });

  it("at Hunger 5 mend agg warns of frenzy and still heals", () => {
    const text = withHealth(0, 1).replace(/^(\s*)hunger: \d+/m, "$1hunger: 5");
    const r = run("mend agg", { text, rng: seq(2) });
    expect(r.entry.text).toBe("Mend aggravated: rolled 2, 2, 2. Hunger 5: frenzy risk. Health: 0 aggravated left (healed 1)");
    expect(sheetOf(r.text!).tracking.health.aggravated).toBe(0);
  });

  it("rest agg recovers 1 aggravated Willpower with no dice, leaving superficial damage alone", () => {
    const r = run("rest agg", { text: withAggWillpower(2, 2), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "set", text: "Rest: 1 aggravated Willpower recovers. 1 aggravated left" });
    expect(sheetOf(r.text!).tracking.willpower).toMatchObject({ superficial: 2, aggravated: 1 });
  });

  it("rest agg with no aggravated Willpower damage changes nothing", () => {
    const r = run("rest agg", { text: withAggWillpower(3, 0), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "No aggravated Willpower damage to recover" });
    expect(r.text).toBeUndefined();
  });

  it("rest with no superficial Willpower damage changes nothing", () => {
    const r = run("rest", { text: withWillpower(0), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "No superficial Willpower damage to recover" });
    expect(r.text).toBeUndefined();
  });
});

describe("Rouse reminder beside a roll (v1.02 / v1.07)", () => {
  it("the roll's receipt reminds of the Rouse check, and no Rouse die is rolled", () => {
    const r = run("(dex, stealth) rouse", { rng: seq(7) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.text).toMatch(/\. Rouse check needed: type rouse$/);
    expect(r.entry.rouse).toBeUndefined();
    expect(r.text).toBeUndefined();
  });
  it("names how many Rouse checks", () => {
    expect(run("(dex) rouse 2", { rng: seq(7) }).entry.text).toMatch(/\. 2 Rouse checks needed: type rouse 2$/);
  });
});

describe("remorse (1.03)", () => {
  // The fixture: Humanity 7 with 1 stain, Hunger 2: 2 empty Humanity boxes.
  const humanity = (rating: number, stains: number, text = TEXT) =>
    text.replace("humanity:  { rating: 7, stains: 1 }", `humanity:  { rating: ${rating}, stains: ${stains} }`);
  const noDice = () => {
    throw new Error("no die should be rolled");
  };

  it("parses remorse; a number is refused", () => {
    const sheet = sheetOf(TEXT);
    expect(parseCommand("remorse", sheet)).toEqual({ kind: "remorse" });
    expect(parseCommand("remorse 2", sheet)).toEqual({ kind: "error", message: "remorse takes no number" });
  });

  it("with no stains, nothing to roll", () => {
    const r = run("remorse", { text: humanity(7, 0), rng: noDice });
    expect(r.entry).toMatchObject({ kind: "error", text: "No stains: no Remorse check needed" });
    expect(r.text).toBeUndefined();
  });

  it("rolls one die per empty Humanity box, never Hunger dice", () => {
    const r = run("remorse", { rng: seq(3, 4) });
    expect(r.entry.kind).toBe("roll");
    expect(r.entry.roll!.dice).toEqual([{ value: 4, hunger: false }, { value: 3, hunger: false }]);
    expect(r.entry.parts).toEqual(["Remorse: 2 empty Humanity boxes"]);
  });

  it("always rolls at least one die", () => {
    const r = run("remorse", { text: humanity(7, 3), rng: seq(8) });
    expect(r.entry.roll!.dice).toHaveLength(1);
  });

  it("any success clears the stains and keeps Humanity", () => {
    const r = run("remorse", { text: humanity(6, 2), rng: seq(2, 6) });
    expect(r.entry.text).toBe("Remorse: success. Stains cleared; Humanity stays 6");
    expect(sheetOf(r.text!).tracking.humanity).toEqual({ rating: 6, stains: 0 });
  });

  it("no success costs 1 Humanity, and the stains clear", () => {
    const r = run("remorse", { rng: seq(1, 5) });
    expect(r.entry.text).toBe("Remorse: failed. Humanity drops to 6; stains cleared");
    expect(sheetOf(r.text!).tracking.humanity).toEqual({ rating: 6, stains: 0 });
  });

  it("is listed in help", () => {
    expect(HELP_LINES.join("\n")).toMatch(/remorse .*stains/);
  });
});
