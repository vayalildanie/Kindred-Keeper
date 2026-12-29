import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALIASES,
  COMMAND_NAMES,
  HELP_LINES,
  addDiff,
  addTrait,
  completeAt,
  completeLast,
  diffNumber,
  parseCommand,
  planPool,
  QUICK_POOLS,
} from "@/lib/rules/command";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

const TEXT = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

function sheetOf(text: string): Sheet {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}
const sheet = sheetOf(TEXT);
const parse = (s: string, sh: Sheet = sheet) => parseCommand(s, sh);

describe("parseCommand: strict parenthesized pool syntax (v1.07)", () => {
  const DS = [
    { label: "Dexterity 3", n: 3 },
    { label: "Stealth 2", n: 2 },
  ];

  it.each([
    ["(dex)", { kind: "roll", pool: 3, parts: [{ label: "Dexterity 3", n: 3 }], difficulty: null }],
    ["(dex, stealth)", { kind: "roll", pool: 5, parts: DS, difficulty: null }],
    ["( dex , stealth )", { kind: "roll", pool: 5, parts: DS, difficulty: null }],
    [
      "(dex, stealth, -2)",
      { kind: "roll", pool: 3, parts: [...DS, { label: "−2", n: -2 }], difficulty: null },
    ],
    [
      "(dex, stealth, +2)",
      { kind: "roll", pool: 7, parts: [...DS, { label: "+2", n: 2 }], difficulty: null },
    ],
    [
      "(dex, stealth, 2)",
      { kind: "roll", pool: 7, parts: [...DS, { label: "+2", n: 2 }], difficulty: null },
    ],
    ["(6)", { kind: "roll", pool: 6, parts: [{ label: "+6", n: 6 }], difficulty: null }],
    [
      "(cha, animal ken)",
      {
        kind: "roll",
        pool: 4,
        parts: [
          { label: "Charisma 4", n: 4 },
          { label: "Animal Ken 0", n: 0 },
        ],
        difficulty: null,
      },
    ],
    [
      "(cha, dominate)",
      {
        kind: "roll",
        pool: 4,
        parts: [
          { label: "Charisma 4", n: 4 },
          { label: "Dominate 0", n: 0 },
        ],
        difficulty: null,
      },
    ],
    [
      "(cha, presence)",
      {
        kind: "roll",
        pool: 6,
        parts: [
          { label: "Charisma 4", n: 4 },
          { label: "Presence 2", n: 2 },
        ],
        difficulty: null,
      },
    ],
    [
      "(int, str)",
      {
        kind: "roll",
        pool: 3,
        parts: [
          { label: "Intelligence 2", n: 2 },
          { label: "Strength 1", n: 1 },
        ],
        difficulty: null,
      },
    ],
    [
      "(wit, awa)",
      {
        kind: "roll",
        pool: 4,
        parts: [
          { label: "Wits 2", n: 2 },
          { label: "Awareness 2", n: 2 },
        ],
        difficulty: null,
      },
    ],
    [
      "(cha, perf)",
      {
        kind: "roll",
        pool: 7,
        parts: [
          { label: "Charisma 4", n: 4 },
          { label: "Performance 3", n: 3 },
        ],
        difficulty: null,
      },
    ],
  ])("accepts %s", (input, expected) => {
    expect(parse(input)).toEqual(expected);
  });

  it("clamps pools reduced below 1 die to minimum 1", () => {
    expect(parse("(dex, -5)")).toMatchObject({ kind: "roll", pool: 1 });
  });

  it.each(["dex + stealth", "6", "roll wits + awareness", "dex + stealth diff 3", "dex"])(
    "rejects bare roll %s without parentheses",
    (input) => {
      expect(parse(input)).toEqual({
        kind: "error",
        message: "Put dice pools in parentheses, e.g. (dex, stealth)",
      });
    },
  );

  it.each(["(dex + stealth)", "( dex+stealth )", "(dex + 2)"])(
    "rejects + inside parentheses in %s",
    (input) => {
      expect(parse(input)).toEqual({
        kind: "error",
        message: "Separate pool traits with commas, e.g. (dex, stealth)",
      });
    },
  );

  it.each([
    ["(dex, )", "Empty item in pool"],
    ["(, dex)", "Empty item in pool"],
    ["(dex,, stealth)", "Empty item in pool"],
    ["()", "Nothing to roll"],
    ["(   )", "Nothing to roll"],
    ["(dex, stealth", "Close the parentheses"],
    ["dex, stealth)", "Close the parentheses"],
    ["((dex))", "One pair of brackets, around the pool"],
    ["(dex) (stealth)", "One pair of brackets, around the pool"],
    ["(cha, pres)", 'I don\'t know "pres"'],
    ["(cha, dom)", 'I don\'t know "dom"'],
    ["(cha, per)", '"per" could be performance or persuasion'],
    ["(d, s)", 'I don\'t know "d"'],
    ["(dex, hacking)", 'I don\'t know "hacking"'],
  ])("rejects %s with %s", (input, message) => {
    expect(parse(input)).toEqual({ kind: "error", message });
  });

  it("blank input is null", () => expect(parse("   ")).toBeNull());
});

describe("parseCommand: + modifiers after ) (v1.07)", () => {
  const DS = [
    { label: "Dexterity 3", n: 3 },
    { label: "Stealth 2", n: 2 },
  ];

  const animalKenSheet = sheetOf(
    TEXT.replace("  performance: [Singing]", "  performance: [Singing]\n  animal_ken: [Hounds]"),
  );

  it("accepts single and +-chained modifiers in any order", () => {
    expect(parse("(dex, stealth) diff 3")).toEqual({
      kind: "roll",
      pool: 5,
      parts: DS,
      difficulty: 3,
    });
    expect(parse("(dex, stealth) vs 4")).toMatchObject({ kind: "roll", pool: 5, difficulty: 4 });
    expect(parse("(dex, stealth) dc 2")).toMatchObject({ kind: "roll", pool: 5, difficulty: 2 });
    expect(parse("(dex, stealth, -2) diff 1")).toEqual({
      kind: "roll",
      pool: 3,
      parts: [...DS, { label: "−2", n: -2 }],
      difficulty: 1,
    });
    expect(parse("(dex, stealth) bs + diff 2")).toEqual({
      kind: "roll",
      pool: 5,
      parts: DS,
      difficulty: 2,
      bloodSurge: true,
    });
    expect(parse("(dex, stealth) blood surge + diff 2")).toEqual({
      kind: "roll",
      pool: 5,
      parts: DS,
      difficulty: 2,
      bloodSurge: true,
    });
    expect(parse("(cha, animal ken) specialty + bs + diff 2", animalKenSheet)).toEqual({
      kind: "roll",
      pool: 5,
      parts: [
        { label: "Charisma 4", n: 4 },
        { label: "Animal Ken 0", n: 0 },
        { label: "Specialty (Hounds) +1", n: 1 },
      ],
      difficulty: 2,
      specialty: ["Hounds"],
      bloodSurge: true,
    });
    expect(parse("(dex, stealth) diff 2 + rouse")).toEqual({
      kind: "roll",
      pool: 5,
      parts: DS,
      difficulty: 2,
      rouse: 1,
    });
    expect(parse("(dex, stealth) rouse 2 + bs")).toEqual({
      kind: "roll",
      pool: 5,
      parts: DS,
      difficulty: null,
      rouse: 2,
      bloodSurge: true,
    });
  });

  it("omits optional roll keys when unset", () => {
    const r = parse("(dex, stealth)");
    expect(r).not.toHaveProperty("rouse");
    expect(r).not.toHaveProperty("specialty");
    expect(r).not.toHaveProperty("bloodSurge");
  });

  it.each([
    "diff 2 (dex, stealth)",
    "vs 3 (dex, stealth)",
    "rouse (dex, stealth)",
    "bs (dex, stealth)",
  ])("rejects modifier before ( in %s", (input) => {
    expect(parse(input)).toEqual({
      kind: "error",
      message: "Put modifiers after the parentheses, e.g. (dex, stealth) diff 3",
    });
  });

  it.each([
    "(dex, stealth) bs diff 2",
    "(dex, stealth) specialty bs",
    "(dex, stealth) diff 2 rouse",
    "(dex, stealth) blood surge diff 2",
  ])("rejects multiple modifiers without + in %s", (input) => {
    expect(parse(input)).toEqual({
      kind: "error",
      message: 'Separate modifiers with "+", e.g. bs + diff 2',
    });
  });

  it.each([
    "(dex, stealth) diff 2 + diff 3",
    "(dex, stealth) bs + blood surge",
    "(cha, persuasion) specialty + specialty",
    "(dex, stealth) rouse + rouse 2",
  ])("rejects duplicate modifier in %s", (input) => {
    expect(parse(input)?.kind).toBe("error");
  });

  it.each([
    ["(dex, stealth) blah", 'I don\'t know "blah"'],
    ["(dex) rouse 4", "Rouse 1 to 3"],
    ["(dex) rouse 0", "Rouse 1 to 3"],
  ])("rejects invalid modifier %s", (input, message) => {
    expect(parse(input)).toEqual({ kind: "error", message });
  });
});

describe("specialty rule (Review Focus 4)", () => {
  const specSheet = sheetOf(
    TEXT.replace(
      "specialties:\n  performance: [Singing]\n  persuasion: [Seduction]",
      "specialties:\n  persuasion: [Art buyers]\n  etiquette: [Elysium]",
    ),
  );

  it("adds +1 die and names the single matching specialty", () => {
    expect(parse("(cha, persuasion) specialty", specSheet)).toEqual({
      kind: "roll",
      pool: 8,
      difficulty: null,
      specialty: ["Art buyers"],
      parts: [
        { label: "Charisma 4", n: 4 },
        { label: "Persuasion 3", n: 3 },
        { label: "Specialty (Art buyers) +1", n: 1 },
      ],
    });
  });

  it("adds only +1 die total when two skills in the pool have specialties", () => {
    expect(parse("(persuasion, etiquette) specialty", specSheet)).toEqual({
      kind: "roll",
      pool: 6,
      difficulty: null,
      specialty: ["Art buyers", "Elysium"],
      parts: [
        { label: "Persuasion 3", n: 3 },
        { label: "Etiquette 2", n: 2 },
        { label: "Specialty +1", n: 1 },
      ],
    });
  });

  it("refuses when the skill in the pool has no specialty", () => {
    expect(parse("(dex, stealth) specialty", specSheet)).toEqual({
      kind: "error",
      message: "None of the skills in this pool have a specialty",
    });
  });

  it("refuses when no skill is in the pool", () => {
    expect(parse("(dex) specialty", specSheet)).toEqual({
      kind: "error",
      message: "None of the skills in this pool have a specialty",
    });
  });
});

describe("parseCommand: other commands & redo", () => {
  it.each([
    ["rouse", { kind: "rouse", count: 1 }],
    ["rouse 2", { kind: "rouse", count: 2 }],
    ["reroll", { kind: "reroll" }],
    ["undo", { kind: "undo" }],
    ["redo", { kind: "redo" }],
    ["/redo", { kind: "redo" }],
    ["REDO", { kind: "redo" }],
    ["willpower", { kind: "willpower", picks: null }],
    ["willpower 2 5 7", { kind: "willpower", picks: [2, 5, 7] }],
    ["willpower 2,5", { kind: "willpower", picks: [2, 5] }],
    ["willpower 1 2 3 4", { kind: "error", message: "Pick up to 3 dice" }],
    ["hunger 3", { kind: "hunger", set: 3 }],
    ["hunger +1", { kind: "hunger", delta: 1 }],
    ["hunger -2", { kind: "hunger", delta: -2 }],
    ["feed", { kind: "feed", amount: 1 }],
    ["feed 2", { kind: "feed", amount: 2 }],
    ["dmg 2 agg wp", { kind: "damage", track: "willpower", type: "aggravated", amount: 2 }],
    ["damage 1", { kind: "damage", track: "health", type: "superficial", amount: 1 }],
    ["stain", { kind: "stain", delta: 1 }],
    ["stain -1", { kind: "stain", delta: -1 }],
    ["humanity 6", { kind: "humanity", set: 6 }],
    ["xp +3", { kind: "xp", delta: 3 }],
    ["help", { kind: "help" }],
    ["?", { kind: "help" }],
    ["/clear", { kind: "clear" }],
  ])("%s", (input, expected) => expect(parse(input)).toEqual(expected));
});

describe("planPool & inline bs (Review Focus 2 & 5)", () => {
  it("splits a plain pool by Hunger with inlineSurge: false", () => {
    expect(planPool("(dex, stealth)", sheet, 0)).toEqual({
      total: 5,
      normal: 3,
      hunger: 2,
      surge: 0,
      surgeNormal: 0,
      surgeHunger: 0,
      inlineSurge: false,
      rouse: 0,
      parts: ["Dexterity 3", "Stealth 2"],
      difficulty: null,
    });
  });

  it("adds a waiting standalone surge to the pool with inlineSurge: false", () => {
    expect(planPool("(dex, stealth)", sheet, 2)).toEqual({
      total: 7,
      normal: 5,
      hunger: 2,
      surge: 2,
      surgeNormal: 2,
      surgeHunger: 0,
      inlineSurge: false,
      rouse: 0,
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"],
      difficulty: null,
    });
  });

  it("previews inline bs using Blood Potency surge dice with inlineSurge: true", () => {
    expect(planPool("(dex, stealth) bs", sheet, 0)).toEqual({
      total: 7,
      normal: 5,
      hunger: 2,
      surge: 2,
      surgeNormal: 2,
      surgeHunger: 0,
      inlineSurge: true,
      rouse: 0,
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"],
      difficulty: null,
    });
  });

  it("returns null when inline bs conflicts with an already-waiting surge (Review Focus 2)", () => {
    expect(planPool("(dex, stealth) bs", sheet, 2)).toBeNull();
  });

  it("stays flicker-free while typing a trailing comma or trailing +", () => {
    expect(planPool("(dex, )", sheet)).toEqual({
      total: 3,
      normal: 1,
      hunger: 2,
      surge: 0,
      surgeNormal: 0,
      surgeHunger: 0,
      inlineSurge: false,
      rouse: 0,
      parts: ["Dexterity 3"],
      difficulty: null,
    });
    expect(planPool("(dex, stealth) bs + ", sheet)).toEqual({
      total: 7,
      normal: 5,
      hunger: 2,
      surge: 2,
      surgeNormal: 2,
      surgeHunger: 0,
      inlineSurge: true,
      rouse: 0,
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"],
      difficulty: null,
    });
  });

  it("Hunger never exceeds the pool", () => {
    expect(planPool("(1)", sheet)).toMatchObject({ total: 1, normal: 0, hunger: 1 });
  });

  it("previews difficulty and Rouse reminder", () => {
    expect(planPool("(dex, stealth) diff 2 + rouse", sheet, 2)).toMatchObject({
      total: 7,
      hunger: 2,
      surge: 2,
      inlineSurge: false,
      difficulty: 2,
      rouse: 1,
    });
  });

  it("returns null for empty parens, bare pools, invalid pools, and non-roll commands", () => {
    expect(planPool("()", sheet)).toBeNull();
    expect(planPool("dex + stealth", sheet)).toBeNull();
    expect(planPool("rouse", sheet)).toBeNull();
    expect(planPool("(dex, hack)", sheet)).toBeNull();
    expect(planPool("", sheet)).toBeNull();
  });

  it("previews only the active ;-chained segment (Review Focus 5)", () => {
    expect(planPool("bs; (dex, stealth)", sheet)).toMatchObject({
      total: 5,
      parts: ["Dexterity 3", "Stealth 2"],
    });
    expect(planPool("(dex, stealth); rouse", sheet)).toBeNull();
    expect(planPool("(3);", sheet)).toBeNull();
  });

  it("plans an empty pool once it has a difficulty (v1.11)", () => {
    expect(planPool("() diff 2", sheet, 2)).toEqual({
      total: 0,
      normal: 0,
      hunger: 0,
      surge: 0,
      surgeNormal: 0,
      surgeHunger: 0,
      inlineSurge: false,
      parts: [],
      difficulty: 2,
      rouse: 0,
    });
    expect(planPool("()", sheet)).toBeNull();
    expect(planPool("() bs", sheet)).toBeNull();
  });
});

describe("addDiff and diffNumber (v1.11)", () => {
  it.each([
    ["", "() diff 1"],
    ["()", "() diff 1"],
    ["(dex, stealth)", "(dex, stealth) diff 1"],
    ["(dex, stealth", "(dex, stealth) diff 1"],
    ["(dex, ", "(dex) diff 1"],
    ["(dex, stealth) bs", "(dex, stealth) bs + diff 1"],
    ["(dex, stealth) bs +", "(dex, stealth) bs + diff 1"],
    ["(dex) diff 3", "(dex) diff 4"],
    ["(dex) diff", "(dex) diff 1"],
    ["(dex) diff + bs", "(dex) diff 1 + bs"],
    ["(dex) difficulty 3", "(dex) difficulty 4"],
    ["(dex) vs 3 + bs", "(dex) vs 4 + bs"],
    ["rouse; (6)", "rouse; (6) diff 1"],
    ["rouse;", "rouse; () diff 1"],
    // A half-typed "diff" is finished, not kept beside a second one (v1.12).
    ["(dex) d", "(dex) diff 1"],
    ["(dex) di", "(dex) diff 1"],
    ["(dex) dif", "(dex) diff 1"],
    ["(dex) bs + di", "(dex) bs + diff 1"],
    ["(dex) bs di", "(dex) bs + diff 1"],
    ["di", "() diff 1"],
    ["diff", "() diff 1"],
    ["rouse; di", "rouse; () diff 1"],
    // A half-typed word anywhere among the modifiers, and beside a difficulty (final review).
    ["(dex) di + bs", "(dex) diff 1 + bs"],
    ["(dex) bs + d + specialty", "(dex) bs + diff 1 + specialty"],
    ["(dex) di + diff 2", "(dex) diff 3"],
  ])("%j becomes %j", (before, after) => expect(addDiff(before)).toBe(after));

  it.each(["rouse", "dex", "(3); rouse", "rouse (dex)", "d"])("%j can't take a difficulty", (line) => {
    expect(addDiff(line)).toBeNull();
  });

  it("diffNumber finds the digits in the whole line", () => {
    expect(diffNumber("rouse; (6) diff 12 + bs")).toEqual({ start: 16, end: 18 });
    expect(diffNumber("(dex) difficulty 3")).toEqual({ start: 17, end: 18 });
    expect(diffNumber("rouse;(6) diff 1")).toEqual({ start: 15, end: 16 });
    expect(diffNumber("(dex)")).toBeNull();
    expect(diffNumber("(dex) diff ")).toBeNull();
  });
});

describe("addTrait, quickPools, completeAt and completeLast (v1.07)", () => {
  it("addTrait builds and extends parenthesized comma-separated pools", () => {
    expect(addTrait("", "dexterity")).toBe("(dexterity)");
    expect(addTrait("()", "dexterity")).toBe("(dexterity)");
    expect(addTrait("(dexterity)", "stealth")).toBe("(dexterity, stealth)");
    expect(addTrait("(dexterity) diff 2", "stealth")).toBe("(dexterity, stealth) diff 2");
    expect(addTrait("bs; (dex)", "stealth")).toBe("bs; (dex, stealth)");
    expect(addTrait("rouse;", "stealth")).toBe("rouse; (stealth)");
  });

  it.each([
    ["willpower 2 3", "(stealth)"],
    ["wp", "(stealth)"],
    ["/WP 2, ", "(stealth)"],
    ["rouse; willpower 2 3", "rouse; (stealth)"],
    ["(dex) diff 2; wp", "(dex) diff 2; (stealth)"],
  ])("after %j a tapped trait starts a new roll (final review)", (line, after) => {
    expect(addTrait(line, "stealth")).toBe(after);
  });

  it("QUICK_POOLS is exactly (dex, stealth), (int, investigation), (cha, persuasion), each a roll (v1.08)", () => {
    expect(QUICK_POOLS).toEqual(["(dex, stealth)", "(int, investigation)", "(cha, persuasion)"]);
    for (const p of QUICK_POOLS) expect(parse(p)?.kind).toBe("roll");
  });

  it("completeAt completes traits inside (...) at cursor without completing Disciplines", () => {
    expect(completeAt("(dex, stea)", sheet, 10)).toEqual({
      value: "(dex, stealth)",
      cursor: 13,
    });
    expect(completeAt("(dex)", sheet, 4)).toEqual({
      value: "(dexterity)",
      cursor: 10,
    });
    expect(completeAt("(pres)", sheet, 5)).toBeNull();
    expect(completeAt("(dom)", sheet, 4)).toBeNull();
    expect(completeAt("(dex, s)", sheet, 7)).toBeNull();
    expect(completeLast("(dex, stea", sheet)).toBe("(dex, stealth");
  });

  it("completeAt completes modifiers after )", () => {
    expect(completeAt("(dex, stealth) spec", sheet, 19)).toEqual({
      value: "(dex, stealth) specialty",
      cursor: 24,
    });
    expect(completeAt("(dex, stealth) bs + di", sheet, 22)).toEqual({
      value: "(dex, stealth) bs + diff 1",
      cursor: 26,
      select: { start: 25, end: 26 },
    });
    expect(completeAt("(dex, stealth) bs", sheet, 17)).toEqual({
      value: "(dex, stealth) bloodsurge",
      cursor: 25,
    });
    expect(completeAt("(dex, stealth) rou", sheet, 18)).toEqual({
      value: "(dex, stealth) rouse",
      cursor: 20,
    });
  });

  it.each([
    ["(dex) d|", "(dex) diff 1", "1"],
    ["(dex) di|", "(dex) diff 1", "1"],
    ["(dex) diff|", "(dex) diff 1", "1"],
    ["(dex) di| + bs", "(dex) diff 1 + bs", "1"],
    ["(dex) diff 2 + di|", "(dex) diff 2", "2"],
    ["(dex) di| + diff 2", "(dex) diff 2", "2"],
    ["rouse; (dex) diff 12 + bs + di|", "rouse; (dex) diff 12 + bs", "12"],
    ["di|", "() diff 1", "1"],
    ["diff|", "() diff 1", "1"],
    ["(3); (dex) di|", "(3); (dex) diff 1", "1"],
    ["rouse; di|", "rouse; () diff 1", "1"],
    ["(dex) di| 3", "(dex) diff 3", "3"],
    ["(dex) di| 12 + bs", "(dex) diff 12 + bs", "12"],
  ])("Tab at %j writes %j with %j selected (v1.12)", (typed, value, selected) => {
    const done = completeAt(typed.replace("|", ""), sheet, typed.indexOf("|"))!;
    expect(done.value).toBe(value);
    expect(done.value.slice(done.select!.start, done.select!.end)).toBe(selected);
    expect(done.cursor).toBe(done.select!.end);
  });

  it("a lone d is still damage, and other completions select nothing", () => {
    expect(completeAt("d", sheet, 1)).toEqual({ value: "damage", cursor: 6 });
    expect(completeAt("(dex) spec", sheet, 10)!.select).toBeUndefined();
  });

  it("completeAt / completeLast outside ( completes only command aliases and COMMAND_NAMES", () => {
    expect(COMMAND_NAMES).toContain("redo");
    expect(completeLast("red", sheet)).toBe("redo");
    expect(completeLast("men", sheet)).toBe("mend");
    expect(completeLast("rer", sheet)).toBe("reroll");
    expect(completeLast("3;men", sheet)).toBe("3; mend");
    expect(completeAt("bs; (dex, stea)", sheet, 14)).toEqual({
      value: "bs; (dex, stealth)",
      cursor: 17,
    });
    expect(completeLast("stea", sheet)).toBeNull();
    expect(completeLast("pres", sheet)).toBeNull();
    expect(completeLast("mel", sheet)).toBeNull();
    expect(completeLast("re", sheet)).toBeNull();
  });
});

describe("aliases", () => {
  it("the alias table is r, rr, u, wp, bs", () =>
    expect(ALIASES).toEqual({ r: "rouse", rr: "reroll", u: "undo", wp: "willpower", bs: "bloodsurge" }));

  it.each([
    ["u", { kind: "undo" }],
    ["U", { kind: "undo" }],
    ["rr", { kind: "reroll" }],
    ["r", { kind: "rouse", count: 1 }],
    ["wp", { kind: "willpower", picks: null }],
    ["wp 2 3", { kind: "willpower", picks: [2, 3] }],
  ])("Enter on %s runs its command", (input, cmd) => expect(parse(input)).toEqual(cmd));

  it("r is only rouse: r followed by a pool is refused", () => {
    expect(parse("r (dex, stealth)")?.kind).toBe("error");
    expect(parse("r 6")?.kind).toBe("error");
  });

  it.each([
    ["R", "rouse"],
    ["RR", "reroll"],
    ["U", "undo"],
    ["WP", "willpower"],
    ["wil", "willpower"],
    ["/u", "undo"],
  ])("Tab completes %s to %s", (input, out) => expect(completeLast(input, sheet)).toBe(out));

  it("help lists each alias beside its command", () => {
    const help = HELP_LINES.join("\n");
    for (const [alias, name] of Object.entries(ALIASES)) {
      expect(help).toMatch(new RegExp(`\\b${name} · ${alias}\\b`));
    }
  });
});

describe("caps", () => {
  it("a pool above 30 dice is refused, so the preview can't freeze", () => {
    expect(parse("(9999999)")).toEqual({ kind: "error", message: "Pools stop at 30 dice" });
    expect(parse("(dex, 30)")).toEqual({ kind: "error", message: "Pools stop at 30 dice" });
    expect(parse("(cha, persuasion, 23) specialty")).toEqual({
      kind: "error",
      message: "Pools stop at 30 dice",
    });
    expect(parse("(30)")).toMatchObject({ kind: "roll", pool: 30 });
    expect(planPool("(9999999)", sheet)).toBeNull();
  });

  it("xp adds at most 100 at a time", () => {
    expect(parse("xp +101")).toEqual({ kind: "error", message: "At most 100 experience at a time" });
    expect(parse("xp +100")).toEqual({ kind: "xp", delta: 100 });
  });
});

describe("standalone bloodsurge", () => {
  it.each(["bloodsurge", "blood surge", "BS", "/bs"])("%s is a Blood Surge", (input) =>
    expect(parse(input)).toEqual({ kind: "bloodsurge" }),
  );
  it("Tab writes bs out", () => expect(completeLast("bs", sheet)).toBe("bloodsurge"));
});

describe("mend and rest parsing", () => {
  it.each([
    ["mend", { kind: "mend", count: 1 }],
    ["mend 2", { kind: "mend", count: 2 }],
    ["mend 3", { kind: "mend", count: 3 }],
    ["mend 0", { kind: "error", message: "Mend 1 to 3 times" }],
    ["mend 4", { kind: "error", message: "Mend 1 to 3 times" }],
    ["rest", { kind: "rest", amount: null }],
    ["rest 2", { kind: "rest", amount: 2 }],
    ["rest 0", { kind: "error", message: "Rest at least 1" }],
    ["mend agg", { kind: "mend", count: 1, agg: true }],
    ["mend aggravated", { kind: "mend", count: 1, agg: true }],
    ["mend agg 2", { kind: "error", message: "mend agg takes no number; run it again to mend more" }],
    ["mend 2 agg", { kind: "error", message: "mend agg takes no number; run it again to mend more" }],
    ["rest agg", { kind: "rest", amount: null, agg: true }],
    ["rest aggravated", { kind: "rest", amount: null, agg: true }],
    ["rest agg 2", { kind: "error", message: "rest agg takes no number; run it again to recover more" }],
    ["rest 2 agg", { kind: "error", message: "rest agg takes no number; run it again to recover more" }],
  ])("%s", (input, cmd) => expect(parse(input)).toEqual(cmd));
});

describe("help menu (v1.07)", () => {
  const help = HELP_LINES.join("\n");

  it.each([
    "help · ?",
    "feed · feed 2",
    "(dex, stealth)",
    "(dex, stealth) specialty + bs + diff 2",
    "(dex, stealth) rouse",
    "bloodsurge · bs",
    "redo",
  ])("lists %s", (text) => expect(help).toContain(text));

  it("shows three dice in the Willpower example (v1.12)", () => {
    expect(help).toContain("willpower 2 4 6");
    expect(help).not.toContain("willpower 2 5");
  });

  it("states the limits and key behaviors", () => {
    expect(help).toMatch(/mend · mend 3 .*up to 3/);
    expect(help).toMatch(/rest 2 .*exactly 2/);
    expect(help).toMatch(/mend agg .*3 Rouse checks.*1 aggravated Health/);
    expect(help).toMatch(/rest agg .*1 aggravated Willpower/);
    expect(help).toMatch(/\(3\); rouse; dmg 1 .*one after another/);
    expect(help).toMatch(/\bvs\b.*\bdc\b/);
    expect(help).toMatch(/xp \+3 .*up to 100 at a time/);
    expect(help).not.toMatch(/unlock editing first/);
    expect(help).toMatch(/remorse .*stains/);
  });

  it("every line is a command and a description, the descriptions lined up in one column", () => {
    const starts = HELP_LINES.map((l) => {
      const parts = l.split(/\s{2,}/);
      expect(parts, l).toHaveLength(2);
      return l.indexOf(parts[1]);
    });
    expect(new Set(starts).size).toBe(1);
  });
});

describe("heal is gone (v1.08)", () => {
  it.each(["heal 1", "heal 1 agg", "heal 1 agg wp", "HEAL 2 sup hp"])("%s is refused like any unknown word", (s) => {
    expect(parse(s)).toEqual({ kind: "error", message: "Put dice pools in parentheses, e.g. (dex, stealth)" });
  });

  it("no help line's command column names heal, and Tab no longer offers it", () => {
    for (const line of HELP_LINES) expect(line.slice(0, 40), line).not.toMatch(/\bheal\b/);
    expect(COMMAND_NAMES).not.toContain("heal");
  });
});

describe("command words in any case (v1.08)", () => {
  it.each([
    ["UNDO", { kind: "undo" }],
    ["Undo", { kind: "undo" }],
    ["REDO", { kind: "redo" }],
    ["Reroll", { kind: "reroll" }],
    ["RR", { kind: "reroll" }],
    ["Clear", { kind: "clear" }],
    ["HELP", { kind: "help" }],
    ["Willpower", { kind: "willpower", picks: null }],
    ["Feed", { kind: "feed", amount: 1 }],
  ])("%s", (input, expected) => expect(parse(input)).toEqual(expected));
});

describe("advantages add and flaws subtract (1.14 patch)", () => {
  const one = (name: string, dots: number) => ({ name, dots, from: null, note: null });
  const with1 = (resolve: number, flaw: [string, number]): Sheet => ({
    ...sheet,
    attributes: { ...sheet.attributes, resolve },
    tracking: { ...sheet.tracking, hunger: 0 },
    merits: [],
    backgrounds: [one("Haven", 2)],
    loresheets: [],
    flaws: [one(...flaw)],
  });

  it("names each with its dots, the flaw as a penalty", () => {
    const sh = with1(3, ["Prey Exclusion (Mortals)", 1]);
    expect(parse("(resolve, haven, prey exclusion) diff 2", sh)).toEqual({
      kind: "roll",
      pool: 4,
      parts: [{ label: "Resolve 3", n: 3 }, { label: "Haven 2", n: 2 }, { label: "Prey Exclusion (Mortals) −1", n: -1 }],
      difficulty: 2,
    });
    expect(planPool("(resolve, haven, prey exclusion) diff 2", sh)).toMatchObject({ total: 4, parts: ["Resolve 3", "Haven 2", "Prey Exclusion (Mortals) −1"] });
  });
  it("refuses a minus before a name", () => {
    expect(parse("(resolve, -haven)", with1(2, ["Enemy", 1]))).toEqual({ kind: "error", message: 'I don\'t know "-haven"' });
  });
  it("Blood Surge dice go on top of the 1 die left", () => {
    const sh = with1(1, ["Enemy", 3]);
    const surge = planPool("(resolve, enemy) bs", sh)!.surge;
    expect(surge).toBeGreaterThan(0);
    expect(planPool("(resolve, enemy) bs", sh)!.total).toBe(1 + surge);
    expect(planPool("(resolve, enemy)", sh, 2)!.total).toBe(3);
  });
  it.each(["(resolve, enemy)", "(enemy)", "(enemy, resolve)"])("%s never drops below 1 die", (line) => {
    const sh = with1(1, ["Enemy", 3]);
    expect(parse(line, sh)).toMatchObject({ kind: "roll", pool: 1 });
    expect(planPool(line, sh)?.total).toBe(1);
  });
});
