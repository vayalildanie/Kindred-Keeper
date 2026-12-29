// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCommand } from "@/lib/rules/command";
import { ATTRIBUTES, DISCIPLINES, SKILLS } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { openSheet, small } from "../../support/samples";

/** Typed out, not worked out: what a player may type for each trait. */
const SHORT: Record<string, string> = {
  strength: "str", dexterity: "dex", stamina: "sta", charisma: "cha", manipulation: "man", composure: "com",
  intelligence: "int", wits: "wit", resolve: "res",
  athletics: "ath", brawl: "bra", craft: "cra", drive: "dri", firearms: "fir", larceny: "lar", melee: "mel", stealth: "ste", survival: "sur",
  animal_ken: "ani", etiquette: "eti", insight: "ins", intimidation: "inti", leadership: "lea", performance: "perf", persuasion: "pers",
  streetwise: "stre", subterfuge: "sub",
  academics: "aca", awareness: "awa", finance: "fin", investigation: "inv", medicine: "med", occult: "occ", politics: "pol", science: "sci",
  technology: "tec",
};
const base = openSheet(small());
const blank: Sheet = {
  ...base,
  attributes: Object.fromEntries(ATTRIBUTES.map((k) => [k, 1])),
  skills: Object.fromEntries(SKILLS.map((k) => [k, 0])),
  disciplines: base.disciplines.map((d) => ({ ...d, dots: 0 })),
};
const spoken = (key: string) => key.replace(/_/g, " ");
/** The dice a line rolls, or the refusal. */
const pool = (line: string, sheet: Sheet) => {
  const c = parseCommand(line, sheet);
  return c?.kind === "roll" ? c.pool : c?.kind === "error" ? c.message : c?.kind;
};

describe("every trait name rolls its own dots", () => {
  it("there are 9 attributes, 27 skills, 12 Disciplines and 36 short names", () => {
    expect([ATTRIBUTES.length, SKILLS.length, DISCIPLINES.length]).toEqual([9, 27, 12]);
    expect(Object.keys(SHORT).sort()).toEqual([...ATTRIBUTES, ...SKILLS].sort());
    expect(new Set(Object.values(SHORT)).size).toBe(36);
  });

  it.each(ATTRIBUTES)("%s", (key) => {
    const sheet = { ...blank, attributes: { ...blank.attributes, [key]: 5 } };
    for (const name of [key, key.toUpperCase(), SHORT[key], SHORT[key].toUpperCase()]) expect(pool(`(${name})`, sheet), name).toBe(5);
  });

  it.each(SKILLS)("%s", (key) => {
    const sheet = { ...blank, skills: { ...blank.skills, [key]: 5 } };
    for (const name of [spoken(key), spoken(key).toUpperCase(), SHORT[key], SHORT[key].toUpperCase()]) expect(pool(`(${name})`, sheet), name).toBe(5);
  });

  it.each(DISCIPLINES)("%s, by its whole name only", (key) => {
    const sheet = { ...blank, disciplines: blank.disciplines.map((d) => (d.key === key ? { ...d, dots: 5 } : d)) };
    for (const name of [spoken(key), spoken(key).toUpperCase()]) expect(pool(`(${name})`, sheet), name).toBe(5);
    // "anima" means Animal Ken, so only the dots tell.
    expect(pool(`(${key.slice(0, 5)})`, sheet)).not.toBe(5);
  });

  it("every attribute with every skill adds both, by full and short names", () => {
    const wrong: string[] = [];
    for (const [i, attribute] of ATTRIBUTES.entries()) {
      for (const [j, skill] of SKILLS.entries()) {
        const [x, y] = [1 + (i % 5), 1 + (j % 5)];
        const sheet = { ...blank, attributes: { ...blank.attributes, [attribute]: x }, skills: { ...blank.skills, [skill]: y } };
        for (const line of [`(${attribute}, ${spoken(skill)})`, `(${SHORT[attribute]}, ${SHORT[skill]})`]) if (pool(line, sheet) !== x + y) wrong.push(line);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("advantages add, flaws subtract, brackets are left out, and a pool is never below 1", () => {
    const entry = (name: string, dots: number) => [{ name, dots, from: null, note: null }];
    for (let dots = 1; dots <= 6; dots++) {
      for (const section of ["merits", "backgrounds", "loresheets"] as const) {
        expect(pool("(3, night market)", { ...blank, [section]: entry("Night Market (Docks)", dots) }), section).toBe(3 + dots);
      }
      expect(pool("(3, night market)", { ...blank, flaws: entry("Night Market (Docks)", dots) })).toBe(Math.max(1, 3 - dots));
    }
  });
});
