/**
 * What a character qualifies for: what a power, ritual, ceremony or formula is missing (amalgam and prerequisites,
 * from the power list), what a Discipline's dots can offer, how many are left to choose, and what the Lock reminder
 * lists. Pure: no React.
 */
import { CLANS } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { LIST_FOR, findEntry, powerList, type ListEntry, type ListKind } from "./list";
import { parseAmalgam, parsePrerequisite, type Requirement } from "./prerequisite";

export interface Choice {
  entry: ListEntry;
  /** What's unmet, in words ("Obfuscate 2", "Compel or Mesmerize", "clan Tzimisce"); empty when it can be taken. */
  missing: string[];
}

export interface Shortfall {
  /** "Dementation (Dominate 2)". */
  label: string;
  needs: string[];
}

const words = (key: string) => key.split("_").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");

function disciplineLabel(sheet: Sheet, key: string): string {
  return sheet.disciplines.find((d) => d.key === key)?.label ?? words(key);
}

/** Every power and rite name on the sheet. */
function namesOn(sheet: Sheet): Set<string> {
  return new Set(sheet.disciplines.flatMap((d) => [...d.powers, ...d.rituals, ...d.ceremonies, ...d.formulae].map((p) => p.name)));
}

function met(r: Requirement, sheet: Sheet, names: Set<string>): boolean {
  if (r.kind === "name") return names.has(r.name);
  if (r.kind === "clan") return sheet.clan.key === r.key;
  return (sheet.disciplines.find((d) => d.key === r.discipline)?.dots ?? 0) >= r.dots;
}

function said(r: Requirement, sheet: Sheet): string {
  if (r.kind === "name") return r.name;
  if (r.kind === "clan") return `clan ${CLANS.find(([k]) => k === r.key)?.[1] ?? words(r.key)}`;
  return `${disciplineLabel(sheet, r.discipline)} ${r.dots}`;
}

/** What `entry` still needs on this sheet: its amalgam, then each unmet part of its prerequisite. */
export function missingFor(entry: ListEntry, sheet: Sheet): string[] {
  const names = namesOn(sheet);
  const groups: Requirement[][] = [];
  const amalgam = entry.amalgam ? parseAmalgam(entry.amalgam) : null;
  if (amalgam) groups.push([amalgam]);
  if (entry.prerequisite) groups.push(...parsePrerequisite(entry.prerequisite));
  return groups.filter((g) => !g.some((r) => met(r, sheet, names))).map((g) => g.map((r) => said(r, sheet)).join(" or "));
}

/** A power or rite on the sheet: a listed name is checked by the list; an unlisted one by its own `requires` line. */
export function missingForSheetItem(item: { name: string; requires: string | null }, sheet: Sheet): string[] {
  const entry = findEntry(item.name);
  if (entry) return missingFor(entry, sheet);
  const own = item.requires ? parseAmalgam(item.requires) : null;
  return own && !met(own, sheet, namesOn(sheet)) ? [said(own, sheet)] : [];
}

/** Approved entries of this Discipline and kind at `maxLevel` or below that the sheet doesn't have, by level. */
export function choicesFor(sheet: Sheet, discipline: string, kind: ListKind, maxLevel: number): Choice[] {
  const had = namesOn(sheet);
  return powerList()
    .filter((e) => e.discipline === discipline && e.kind === kind && e.approved && e.level <= maxLevel && !had.has(e.name))
    .map((entry, i) => ({ entry, missing: missingFor(entry, sheet), i }))
    .sort((a, b) => a.entry.level - b.entry.level || a.i - b.i)
    .map(({ entry, missing }) => ({ entry, missing }));
}

/** Dots not yet matched by a power, and (Blood Sorcery, Oblivion, Thin-blood Alchemy) by a rite. */
export function toChoose(sheet: Sheet, discipline: string): { powers: number; rites: number } {
  const d = sheet.disciplines.find((x) => x.key === discipline);
  if (!d) return { powers: 0, rites: 0 };
  const list = LIST_FOR[discipline];
  return {
    powers: discipline === "thin_blood_alchemy" ? 0 : Math.max(0, d.dots - d.powers.length),
    rites: list ? Math.max(0, d.dots - d[list].length) : 0,
  };
}

/** Every power and rite on the sheet missing an amalgam or prerequisite, in Discipline order. */
export function shortfalls(sheet: Sheet): Shortfall[] {
  return sheet.disciplines.flatMap((d) =>
    [...d.powers, ...d.rituals.map((r) => ({ ...r, requires: null })), ...d.ceremonies.map((r) => ({ ...r, requires: null })), ...d.formulae.map((r) => ({ ...r, requires: null }))].flatMap((p) => {
      const needs = missingForSheetItem(p, sheet);
      const level = p.level ?? findEntry(p.name)?.level ?? null;
      return needs.length ? [{ label: `${p.name} (${d.label}${level !== null ? ` ${level}` : ""})`, needs }] : [];
    }),
  );
}
