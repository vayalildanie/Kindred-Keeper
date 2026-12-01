import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALIASES, HELP_LINES, addTrait, completeLast, parseCommand, planPool, quickPools } from "@/lib/rules/command";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

function sheetOf(text: string): Sheet {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}
const sheet = sheetOf(readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8"));
const parse = (s: string) => parseCommand(s, sheet);

describe("parseCommand: rolls", () => {
  it("attribute + skill with a difficulty", () => {
    expect(parse("dex + stealth diff 3")).toEqual({
      kind: "roll", pool: 5, difficulty: 3, parts: [{ label: "Dexterity 3", n: 3 }, { label: "Stealth 2", n: 2 }],
    });
  });
  it("prefixes, a bonus and vs", () => {
    expect(parse("cha+pers+1 vs 4")).toMatchObject({ kind: "roll", pool: 8, difficulty: 4 });
  });
  it("a discipline counts its dots", () => {
    expect(parse("presence + cha")).toMatchObject({ kind: "roll", pool: 6 });
  });
  it("spaces and underscores in names", () => {
    expect(parse("cha + animal ken")).toMatchObject({ pool: 4, parts: [{ label: "Charisma 4" }, { label: "Animal Ken 0" }] });
  });
  it("attribute abbreviations win over other prefixes", () => {
    expect(parse("int + str")).toMatchObject({ kind: "roll", pool: 3 });
  });
  it("a plain number, a minus, and the minimum of 1", () => {
    expect(parse("6")).toMatchObject({ kind: "roll", pool: 6, difficulty: null });
    expect(parse("dex - 5")).toMatchObject({ kind: "roll", pool: 1 });
    expect(parse("roll wits + awareness")).toMatchObject({ kind: "roll", pool: 4 });
  });
  it("ambiguous and unknown names are errors (Review Focus 3)", () => {
    const amb = parse("d + s");
    expect(amb?.kind).toBe("error");
    expect(amb?.kind === "error" && amb.message).toMatch(/dexterity.*drive/i);
    expect(parse("dex + hacking")).toEqual({ kind: "error", message: 'I don\'t know "hacking"' });
  });
  it("blank input is null", () => expect(parse("   ")).toBeNull());
});

describe("parseCommand: other commands", () => {
  it.each([
    ["rouse", { kind: "rouse", count: 1 }],
    ["rouse 2", { kind: "rouse", count: 2 }],
    ["reroll", { kind: "reroll" }],
    ["undo", { kind: "undo" }],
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
    ["heal 1", { kind: "heal", track: "health", type: "superficial", amount: 1 }],
    ["stain", { kind: "stain", delta: 1 }],
    ["stain -1", { kind: "stain", delta: -1 }],
    ["humanity 6", { kind: "humanity", set: 6 }],
    ["xp +3", { kind: "xp", delta: 3 }],
    ["help", { kind: "help" }],
    ["?", { kind: "help" }],
    ["/clear", { kind: "clear" }],
  ])("%s", (input, expected) => expect(parse(input)).toEqual(expected));
});

describe("planPool", () => {
  it("splits the pool by Hunger", () => {
    expect(planPool("dex + stealth", sheet)).toEqual({ total: 5, normal: 3, hunger: 2, surge: 0, surgeNormal: 0, surgeHunger: 0, rouse: 0, parts: ["Dexterity 3", "Stealth 2"], difficulty: null });
  });
  it("Hunger never exceeds the pool", () => expect(planPool("1", sheet)).toMatchObject({ total: 1, normal: 0, hunger: 1 }));
  it("is null for anything that is not a roll", () => {
    expect(planPool("rouse", sheet)).toBeNull();
    expect(planPool("dex + hack", sheet)).toBeNull();
    expect(planPool("", sheet)).toBeNull();
  });
});

describe("quickPools and completion", () => {
  it("gives 4 chips that all parse as rolls", () => {
    const chips = quickPools(sheet);
    expect(chips).toHaveLength(4);
    for (const c of chips) expect(parse(c.command)?.kind).toBe("roll");
  });
  it("completes the last unique name", () => {
    expect(completeLast("dex + stea", sheet)).toBe("dex + stealth");
    expect(completeLast("pres", sheet)).toBe("presence");
    expect(completeLast("dex + s", sheet)).toBeNull();
  });
  it("has help lines", () => expect(HELP_LINES.length).toBeGreaterThan(5));
});

describe("aliases (v1.02)", () => {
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
  it("r is only rouse: r followed by a pool is input like any other the command line doesn't know", () => {
    expect(parse("r dex + stealth")?.kind).toBe("error");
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
  it("Tab on an ambiguous single word completes nothing", () => expect(completeLast("st", sheet)).toBeNull());
  it("Tab on a single word still completes a trait", () => expect(completeLast("stea", sheet)).toBe("stealth"));
  it("Tab still completes the last trait of a pool", () => expect(completeLast("dex + stea", sheet)).toBe("dex + stealth"));
  it("help lists each alias beside its command", () => {
    const help = HELP_LINES.join("\n");
    for (const [alias, name] of Object.entries(ALIASES)) expect(help).toMatch(new RegExp(`\\b${name} · ${alias}\\b`));
  });
});

describe("caps (v1.02)", () => {
  it("a pool above 30 dice is refused, so the preview can't freeze", () => {
    expect(parse("9999999")).toEqual({ kind: "error", message: "Pools stop at 30 dice" });
    expect(parse("dex + 30")).toEqual({ kind: "error", message: "Pools stop at 30 dice" });
    expect(parse("30")).toMatchObject({ kind: "roll", pool: 30 });
    expect(planPool("9999999", sheet)).toBeNull();
  });
  it("xp adds at most 100 at a time", () => {
    expect(parse("xp +101")).toEqual({ kind: "error", message: "At most 100 experience at a time" });
    expect(parse("xp +100")).toEqual({ kind: "xp", delta: 100 });
  });
});

describe("Tab: traits before command names (final review)", () => {
  it.each([["wi", "wits"], ["re", "resolve"], ["wil", "willpower"], ["rer", "reroll"]])(
    "%s completes to %s", (input, out) => expect(completeLast(input, sheet)).toBe(out));
});

describe("bloodsurge parsing and preview (v1.02)", () => {
  it.each(["bloodsurge", "blood surge", "BS", "/bs"])("%s is a Blood Surge", (input) => expect(parse(input)).toEqual({ kind: "bloodsurge" }));
  it("Tab writes bs out", () => expect(completeLast("bs", sheet)).toBe("bloodsurge"));
  it("planPool adds a waiting surge to the pool and splits it", () => {
    expect(planPool("dex + stealth", sheet, 2)).toEqual({
      total: 7, normal: 5, hunger: 2, surge: 2, surgeNormal: 2, surgeHunger: 0,
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"], difficulty: null, rouse: 0,
    });
    expect(planPool("dex + stealth", sheet)).toMatchObject({ total: 5, surge: 0, parts: ["Dexterity 3", "Stealth 2"] });
  });
});

describe("mend and rest parsing (v1.02)", () => {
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
  it("Tab: men → mend; traits still win (mel → melee, res → resolve)", () => {
    expect(completeLast("men", sheet)).toBe("mend");
    expect(completeLast("mel", sheet)).toBe("melee");
    expect(completeLast("res", sheet)).toBe("resolve");
  });
});

describe("roll syntax with parentheses (v1.02)", () => {
  const DS = [{ label: "Dexterity 3", n: 3 }, { label: "Stealth 2", n: 2 }];
  it.each([
    ["(dex)", { kind: "roll", pool: 3, parts: [{ label: "Dexterity 3", n: 3 }], difficulty: null }],
    ["(dex + stealth)", { kind: "roll", pool: 5, parts: DS, difficulty: null }],
    ["( dex+stealth )", { kind: "roll", pool: 5, parts: DS, difficulty: null }],
    ["(dex + stealth) diff 2", { kind: "roll", pool: 5, parts: DS, difficulty: 2 }],
    ["diff 2 (dex + stealth)", { kind: "roll", pool: 5, parts: DS, difficulty: 2 }],
    ["vs 3 (dex + stealth)", { kind: "roll", pool: 5, parts: DS, difficulty: 3 }],
    ["(dex + stealth) dc 4", { kind: "roll", pool: 5, parts: DS, difficulty: 4 }],
  ])("%s", (input, cmd) => expect(parse(input)).toEqual(cmd));

  it.each([
    ["(dex + stealth) rouse", 1],
    ["rouse (dex + stealth)", 1],
    ["rouse 2 (dex + stealth) diff 3", 2],
    ["diff 3 (dex + stealth) rouse 2", 2],
  ])("%s carries a Rouse reminder, not a Rouse check", (input, n) =>
    expect(parse(input)).toMatchObject({ kind: "roll", pool: 5, rouse: n }));

  it("a bare pool has no Rouse reminder", () => expect(parse("dex + stealth")).not.toHaveProperty("rouse"));

  it.each([
    ["(dex + stealth) blah", 'I don\'t know "blah"'],
    ["(dex + stealth", "Close the parentheses"],
    ["dex + stealth)", "Close the parentheses"],
    ["()", "Nothing to roll"],
    ["((dex))", "One pair of brackets, around the pool"],
    ["(dex) (stealth)", "One pair of brackets, around the pool"],
    ["(dex) rouse 4", "Rouse 1 to 3"],
    ["(dex) diff 2 diff 3", "Only one difficulty"],
    ["rouse 2 rouse (dex)", "Only one Rouse reminder"],
  ])("%s is refused", (input, message) => expect(parse(input)).toEqual({ kind: "error", message }));

  it("r alone is still rouse", () => expect(parse("r")).toEqual({ kind: "rouse", count: 1 }));

  it("Tab completes inside the parentheses", () => {
    expect(completeLast("(dex + stea", sheet)).toBe("(dex + stealth");
    expect(completeLast("(stea", sheet)).toBe("(stealth");
  });

  it("planPool previews a parenthesised pool with its difficulty and Rouse reminder", () => {
    expect(planPool("diff 2 (dex + stealth) rouse", sheet, 2)).toMatchObject({ total: 7, hunger: 2, surge: 2, difficulty: 2, rouse: 1 });
  });
});

describe("help menu (v1.02)", () => {
  const help = HELP_LINES.join("\n");
  it.each(["help · ?", "feed · feed 2", "(brawl + resolve) diff 2", "diff 2 (cha + persuasion)", "(dex + stealth) rouse"])(
    "lists %s", (text) => expect(help).toContain(text));
  it("states the limits", () => {
    expect(help).toMatch(/mend · mend 3 .*up to 3/);
    expect(help).toMatch(/rest 2 .*exactly 2/);
  });
  it("lists mend agg, rest agg and ; chaining", () => {
    expect(help).toMatch(/mend agg .*3 Rouse checks.*1 aggravated Health/);
    expect(help).toMatch(/rest agg .*1 aggravated Willpower/);
    expect(help).toMatch(/3; rouse; dmg 1 .*one after another/);
  });
  it("no longer mentions an r roll prefix", () => expect(help).not.toMatch(/\br (dex|\d)/));
  it("every line is a command and a description, the descriptions lined up in one column", () => {
    const starts = HELP_LINES.map((l) => {
      const parts = l.split(/\s{2,}/);
      expect(parts, l).toHaveLength(2);
      return l.indexOf(parts[1]);
    });
    expect(new Set(starts).size).toBe(1);
  });
  it("mentions the optional words: roll, vs and dc, and wp on heal", () => {
    expect(help).toMatch(/roll 6/);
    expect(help).toMatch(/\bvs\b.*\bdc\b/);
    expect(help).toMatch(/heal 1 agg wp/);
  });
});

describe("the part after the last ; (chained commands)", () => {
  it("planPool previews only the part being typed", () => {
    expect(planPool("rouse; dex + stealth", sheet)).toMatchObject({ total: 5, parts: ["Dexterity 3", "Stealth 2"] });
    expect(planPool("dex + stealth; rouse", sheet)).toBeNull();
    expect(planPool("3;", sheet)).toBeNull();
  });
  it("Tab completes the part being typed and keeps the rest", () => {
    expect(completeLast("rouse; ste", sheet)).toBe("rouse; stealth");
    expect(completeLast("3;men", sheet)).toBe("3; mend");
    expect(completeLast("dex + ste; 3", sheet)).toBeNull();
  });
  it("a tapped trait joins the part being typed", () => {
    expect(addTrait("rouse; dex", "stealth")).toBe("rouse; dex + stealth");
    expect(addTrait("rouse;", "stealth")).toBe("rouse; stealth");
    expect(addTrait("rouse; (dex) diff 2", "stealth")).toBe("rouse; (dex + stealth) diff 2");
  });
});
