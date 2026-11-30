import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HELP_LINES, completeLast, parseCommand, planPool, quickPools } from "@/lib/rules/command";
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
    ["wp reroll", { kind: "wpReroll" }],
    ["willpower reroll", { kind: "wpReroll" }],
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
    expect(planPool("dex + stealth", sheet)).toEqual({ total: 5, normal: 3, hunger: 2, parts: ["Dexterity 3", "Stealth 2"], difficulty: null });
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
