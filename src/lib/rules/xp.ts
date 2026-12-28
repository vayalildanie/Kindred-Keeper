/**
 * Experience costs (V5): what a change to a sheet buys, priced by comparing the sheet before and after.
 * Pure: no React, no storage. The store charges `totalCost(priceChanges(start, now))` while spending is on.
 */
import { DISCIPLINES, inClanDisciplines } from "@/lib/sheet/names";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import type { Advantage, Clan, Rite, Sheet } from "@/lib/sheet/types";

/** One thing bought. `cost` is null when it can't be priced (a ritual, ceremony or formula with no level). */
export interface Purchase {
  label: string;
  cost: number | null;
}

/** The trait-cost table, in the order Advance shows it. */
export const TRAIT_COSTS: readonly { trait: string; cost: string; note?: string }[] = [
  { trait: "Increase an attribute", cost: "new level × 5" },
  { trait: "Increase a skill", cost: "new level × 3", note: "a new skill's first dot costs 3" },
  { trait: "New specialty", cost: "3", note: "the first in Academics, Craft, Performance and Science is free once the skill has a dot" },
  { trait: "Clan Discipline", cost: "new level × 5" },
  { trait: "Other Discipline", cost: "new level × 7" },
  { trait: "Caitiff Discipline", cost: "new level × 6" },
  { trait: "Blood Sorcery ritual", cost: "ritual level × 3" },
  { trait: "Oblivion ceremony", cost: "ceremony level × 3", note: "not in the core table; priced like rituals" },
  { trait: "Thin-blood formula", cost: "formula level × 3" },
  { trait: "Advantage (merit, background, loresheet)", cost: "3 per dot" },
  { trait: "Blood Potency", cost: "new level × 10" },
];

/** Experience per new level of a Discipline: 5 in clan (Alchemy for a thin-blood), 6 for a Caitiff, 7 otherwise. */
export function disciplineRate(key: string, clan: Clan): 5 | 6 | 7 {
  if (!DISCIPLINES.includes(key)) return 7;
  if (clan.kind === "caitiff") return 6;
  if (clan.kind === "thin-blood") return key === "thin_blood_alchemy" ? 5 : 7;
  return inClanDisciplines(clan).includes(key) ? 5 : 7;
}

/** The sum of the non-null costs. */
export function totalCost(ps: readonly Purchase[]): number {
  return ps.reduce((sum, p) => sum + (p.cost ?? 0), 0);
}

const words = (key: string) => key.split("_").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
const fold = (s: string) => s.trim().toLowerCase();

/** Every level from `from + 1` to `to`, each times `rate`; nothing when `to` is not above `from`. */
function levels(from: number, to: number, rate: number): number {
  let cost = 0;
  for (let level = from + 1; level <= to; level++) cost += level * rate;
  return cost;
}

function raise(label: string, from: number, to: number, cost: number): Purchase[] {
  return to > from ? [{ label: `${label} ${from} → ${to}`, cost }] : [];
}

function rated(before: Record<string, number>, after: Record<string, number>, rate: number): Purchase[] {
  return Object.entries(after).flatMap(([key, to]) => {
    const from = before[key] ?? 0;
    return raise(words(key), from, to, levels(from, to, rate));
  });
}

/** Skills whose first specialty is free once they have a dot (1.14). */
export const FREE_SPECIALTY_SKILLS: readonly string[] = ["academics", "craft", "performance", "science"];

/** New specialties: 3 each, but the first is free in those skills when `before` had none there. */
function specialties(before: Sheet, after: Sheet): Purchase[] {
  return Object.entries(after.specialties).flatMap(([skill, names]) => {
    const had = new Set((before.specialties[skill] ?? []).map(fold));
    const freeFirst = had.size === 0 && FREE_SPECIALTY_SKILLS.includes(skill) && (after.skills[skill] ?? 0) > 0;
    return names
      .filter((n) => !had.has(fold(n)))
      .map((n, i) => {
        const label = `Specialty: ${words(skill)} (${n})`;
        return freeFirst && i === 0 ? { label: `${label} (free first one)`, cost: 0 } : { label, cost: 3 };
      });
  });
}

function disciplines(before: Sheet, after: Sheet): Purchase[] {
  const had = new Map(before.disciplines.map((d) => [d.key, d.dots]));
  return after.disciplines.flatMap((d) => {
    const from = had.get(d.key) ?? 0;
    return raise(d.label, from, d.dots, levels(from, d.dots, disciplineRate(d.key, after.clan)));
  });
}

const RITE_LISTS = [
  ["rituals", "Ritual"],
  ["ceremonies", "Ceremony"],
  ["formulae", "Formula"],
] as const;

/** The Discipline whose new dots each bring one free rite of its list (1.05 part B). */
const FREE_WITH_DOTS: Record<string, string> = { blood_sorcery: "rituals", oblivion: "ceremonies", thin_blood_alchemy: "formulae" };

/**
 * New rites: level × 3 each, except that in the Discipline that owns the list, as many as it gained dots are free,
 * the highest-level ones first (the cheapest result for the player).
 */
function rites(before: Sheet, after: Sheet): Purchase[] {
  const had = new Map(before.disciplines.map((d) => [d.key, d]));
  return after.disciplines.flatMap((d) =>
    RITE_LISTS.flatMap(([list, kind]) => {
      const was = had.get(d.key);
      const known = new Set((was?.[list] ?? []).map((r: Rite) => fold(r.name)));
      const fresh = d[list].filter((r) => !known.has(fold(r.name)));
      let free = FREE_WITH_DOTS[d.key] === list ? Math.max(0, d.dots - (was?.dots ?? 0)) : 0;
      const freeOnes = new Set(
        [...fresh].sort((a, b) => (b.level ?? -1) - (a.level ?? -1)).filter(() => free-- > 0),
      );
      return fresh.map((r) =>
        freeOnes.has(r) ? { label: `${kind}: ${r.name} (free with a dot)`, cost: 0 } : { label: `${kind}: ${r.name}`, cost: r.level === null ? null : r.level * 3 },
      );
    }),
  );
}

/** Each name's dots, summed over the lists: a Mask merit beside a Mask background is one name with both dots. */
function dotsByName(...lists: Advantage[][]): Map<string, { name: string; dots: number }> {
  const all = new Map<string, { name: string; dots: number }>();
  for (const a of lists.flat()) all.set(fold(a.name), { name: all.get(fold(a.name))?.name ?? a.name, dots: (all.get(fold(a.name))?.dots ?? 0) + a.dots });
  return all;
}

function advantages(before: Sheet, after: Sheet): Purchase[] {
  const had = dotsByName(before.merits, before.backgrounds, before.loresheets);
  return [...dotsByName(after.merits, after.backgrounds, after.loresheets)].flatMap(([key, { name, dots }]) => {
    const from = had.get(key)?.dots ?? 0;
    return raise(name, from, dots, (dots - from) * 3);
  });
}

/** New flaws are listed so a session shows them, but cost nothing and give nothing back (1.13). */
function flaws(before: Sheet, after: Sheet): Purchase[] {
  const had = dotsByName(before.flaws);
  return [...dotsByName(after.flaws)].flatMap(([key, { name, dots }]) => raise(`Flaw: ${name}`, had.get(key)?.dots ?? 0, dots, 0));
}

/**
 * What going from `before` to `after` buys, in order: attributes, skills, specialties, Disciplines, rites,
 * Blood Potency, advantages, and flaws (at 0). Lowering, play values, maximums, clan, experience and powers cost nothing.
 * Discipline rates use the clan in `after`.
 */
export function priceChanges(before: Sheet, after: Sheet): Purchase[] {
  return [
    ...rated(before.attributes, after.attributes, 5),
    ...rated(before.skills, after.skills, 3),
    ...specialties(before, after),
    ...disciplines(before, after),
    ...rites(before, after),
    ...raise("Blood Potency", before.bloodPotency, after.bloodPotency, levels(before.bloodPotency, after.bloodPotency, 10)),
    ...advantages(before, after),
    ...flaws(before, after),
  ];
}

/** What one more merit, background, loresheet or flaw would add to a session that began at `start` and is at `now`. */
export function costOfAdding(start: Sheet, now: Sheet, section: AdvantageSection, name: string, dots: number): number {
  const next = { ...now, [section]: [...now[section], { name, dots, from: null, note: null }] };
  return totalCost(priceChanges(start, next)) - totalCost(priceChanges(start, now));
}

/** One entry's dots at the session's start (0 when it's new) and now, and what that difference has cost (1.14). */
export function costOfEntry(start: Sheet, now: Sheet, section: AdvantageSection, name: string): { from: number; to: number; cost: number } {
  const dotsIn = (s: Sheet) => s[section].find((a) => fold(a.name) === fold(name))?.dots ?? 0;
  const from = dotsIn(start);
  const back = { ...now, [section]: now[section].map((a) => (fold(a.name) === fold(name) ? { ...a, dots: from } : a)) };
  return { from, to: dotsIn(now), cost: Math.max(0, totalCost(priceChanges(start, now)) - totalCost(priceChanges(start, back))) };
}

/** What one more specialty in `skill` would add to a session that began at `start` and is at `now` (1.14): 0 or 3. */
export function nextSpecialtyCost(start: Sheet, now: Sheet, skill: string): number {
  // No name typed in a file can hold a line break, so this one is never on the sheet already.
  const next = { ...now, specialties: { ...now.specialties, [skill]: [...(now.specialties[skill] ?? []), "one\nmore"] } };
  return totalCost(priceChanges(start, next)) - totalCost(priceChanges(start, now));
}
