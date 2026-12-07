import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

/** The power list, `data/powers/powers.yaml` (rules: `docs/DISCIPLINE-POWERS-CONTEXT.md`). */
const text = readFileSync(resolve(__dirname, "../../../data/powers/powers.yaml"), "utf8");

const DISCIPLINES = [
  "animalism", "auspex", "blood_sorcery", "celerity", "dominate", "fortitude",
  "obfuscate", "oblivion", "potence", "presence", "protean", "thin_blood_alchemy",
];
const TYPES = ["powers", "rituals", "ceremonies", "formulae"];
const TEXT_FIELDS = [
  "effect", "cost", "amalgam", "prerequisite", "origin", "resonance",
  "duration", "dice_pool", "opposing_pool", "notes",
];
const FIELDS = new Set(["name", "level", "source", "errata", "owner_checked", "approved_book", ...TEXT_FIELDS]);

type Entry = Record<string, unknown>;
const list = parse(text, { uniqueKeys: true }) as Record<string, Record<string, Entry[]>>;
const entries = Object.entries(list).flatMap(([d, types]) =>
  Object.entries(types).flatMap(([t, items]) => items.map((e) => ({ d, t, e }))),
);

describe("the power list (data/powers/powers.yaml)", () => {
  it("lists the 12 Disciplines in order, with only known types", () => {
    expect(Object.keys(list)).toEqual(DISCIPLINES);
    for (const types of Object.values(list)) {
      for (const t of Object.keys(types)) expect(TYPES).toContain(t);
    }
  });

  it("gives every entry a name, a level from 1 to 5 and at least one book", () => {
    for (const { d, t, e } of entries) {
      const where = `${d}.${t}: ${String(e.name)}`;
      expect(typeof e.name, where).toBe("string");
      expect([1, 2, 3, 4, 5], where).toContain(e.level);
      expect(Array.isArray(e.source) && e.source.length > 0, where).toBe(true);
    }
  });

  it("has no misspelled or empty fields, and flags are only ever written one way", () => {
    for (const { d, t, e } of entries) {
      const where = `${d}.${t}: ${String(e.name)}`;
      for (const k of Object.keys(e)) expect(FIELDS.has(k), `${where} has "${k}"`).toBe(true);
      for (const k of TEXT_FIELDS) if (k in e) expect(String(e[k]).trim(), `${where} ${k}`).not.toBe("");
      if ("errata" in e) expect(e.errata, where).toBe(true);
      if ("owner_checked" in e) expect(e.owner_checked, where).toBe(true);
      if ("approved_book" in e) expect(e.approved_book, where).toBe(false);
    }
  });

  it("keeps each type in level order with no entry listed twice", () => {
    for (const [d, types] of Object.entries(list)) {
      for (const [t, items] of Object.entries(types)) {
        const levels = items.map((e) => e.level as number);
        expect(levels, `${d}.${t}`).toEqual([...levels].sort((a, b) => a - b));
        const keys = items.map((e) => `${String(e.level)} ${String(e.name)}`);
        expect(new Set(keys).size, `${d}.${t}`).toBe(keys.length);
      }
    }
  });

  it("matches the totals in the Context Doc (293 approved, 119 not yet)", () => {
    expect(entries).toHaveLength(412);
    expect(entries.filter(({ e }) => e.approved_book !== false)).toHaveLength(293);
  });
});
