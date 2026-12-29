// @vitest-environment node
import { describe, expect, it } from "vitest";
import { priceChanges, totalCost } from "@/lib/rules/xp";
import { ATTRIBUTES, CLANS, DISCIPLINES, SKILLS, resolveClan } from "@/lib/sheet/names";
import type { Rite, Sheet } from "@/lib/sheet/types";
import { openSheet, small } from "../../support/samples";
import { CLAN_DISCIPLINES, price } from "../../support/v5-prices";

const base = openSheet(small());
const app = (start: Sheet, now: Sheet) => totalCost(priceChanges(start, now));
const levels = (max: number) => Array.from({ length: max + 1 }, (_, from) => Array.from({ length: max + 1 }, (_, to) => [from, to] as const)).flat();

/** Compares the app with the separate table for every from and to, and counts the raises that cost something. */
function sweep(max: number, make: (dots: number) => Sheet) {
  const wrong: string[] = [];
  let paid = 0;
  for (const [from, to] of levels(max)) {
    const [start, now] = [make(from), make(to)];
    const got = app(start, now);
    if (got !== price(start, now) || (to <= from && got !== 0)) wrong.push(`${from} → ${to}: ${got}, not ${price(start, now)}`);
    if (got > 0) paid++;
  }
  expect(wrong).toEqual([]);
  expect(paid).toBe((max * (max + 1)) / 2);
}

describe("every single raise, against a separately typed table", () => {
  it.each(ATTRIBUTES)("%s", (key) => sweep(5, (dots) => ({ ...base, attributes: { ...base.attributes, [key]: dots } })));
  it.each(SKILLS)("%s", (key) => sweep(5, (dots) => ({ ...base, skills: { ...base.skills, [key]: dots } })));
  it("Blood Potency", () => sweep(10, (bloodPotency) => ({ ...base, bloodPotency })));

  it("the separate table knows every clan", () => expect([...Object.keys(CLAN_DISCIPLINES), "Caitiff"].sort()).toEqual(CLANS.map(([, label]) => label).sort()));
  it.each([...CLANS.map(([, label]) => label), "Velvet Court"])("every Discipline for %s", (label) => {
    const clan = resolveClan(label);
    for (const key of DISCIPLINES) sweep(5, (dots) => ({ ...base, clan, disciplines: base.disciplines.map((d) => (d.key === key ? { ...d, dots } : d)) }));
  });
});

describe("rites, specialties and advantages", () => {
  const rites = (list: string, ...ls: (number | null)[]): Rite[] => ls.map((level, i) => ({ name: `${list} ${i}`, level, note: null }));
  it.each([
    ["blood_sorcery", "rituals"],
    ["oblivion", "ceremonies"],
    ["thin_blood_alchemy", "formulae"],
  ] as const)("%s: as many free %s as dots gained, the highest first", (key, list) => {
    const at = (dots: number, own: Rite[]) => ({ ...base, disciplines: base.disciplines.map((d) => (d.key === key ? { ...d, dots, [list]: own } : d)) });
    for (const [from, to] of levels(3)) {
      for (const added of [[1], [1, 3], [3, 1, 2], [null, 2], [2, 2, 5, 1]]) {
        const start = at(from, rites("Old", 2));
        const now = at(to, [...rites("Old", 2), ...rites("New", ...added)]);
        expect(app(start, now), `${from} → ${to} with ${added}`).toBe(price(start, now));
      }
    }
    // By hand: no dots gained, levels 1 and 3 cost 12; with one dot gained, the 3 is free.
    expect(app(at(2, []), at(2, rites("New", 1, 3)))).toBe(12);
    expect(app(at(2, []), at(3, rites("New", 1, 3))) - app(at(2, []), at(3, []))).toBe(3);
  });

  it("a first and second specialty in every skill, with and without a dot", () => {
    for (const skill of SKILLS) {
      for (const dots of [0, 1]) {
        const at = (...names: string[]) => ({ ...base, skills: { ...base.skills, [skill]: dots }, specialties: names.length ? { [skill]: names } : {} });
        const cases = [[at(), at("A")], [at(), at("A", "B")], [at("A"), at("a", "B")], [at("A"), at("B")], [at("A", "B"), at("A")]];
        for (const [start, now] of cases) expect(app(start, now), `${skill} ${dots}`).toBe(price(start, now));
        const free = ["academics", "craft", "performance", "science"].includes(skill) && dots === 1;
        expect(app(at(), at("A", "B"))).toBe(free ? 3 : 6);
      }
    }
  });

  it("advantages cost by their name's total, in whichever list; flaws cost nothing", () => {
    const entry = (name: string, dots: number) => ({ name, dots, from: null, note: null });
    const start = { ...base, merits: [entry("Mask", 1)], backgrounds: [entry("Haven", 2)] };
    const cases: [Sheet, number][] = [
      [{ ...start, backgrounds: [entry("Haven", 6)] }, 12],
      [{ ...start, backgrounds: [], loresheets: [entry("haven", 2)] }, 0],
      [{ ...start, backgrounds: [entry("Haven", 2), entry("Mask", 2)] }, 6],
      [{ ...start, merits: [], backgrounds: [entry("Haven", 1)] }, 0],
      [{ ...start, flaws: [entry("Enemy", 5)] }, 0],
    ];
    for (const [now, want] of cases) expect([app(start, now), price(start, now)]).toEqual([want, want]);
  });
});
