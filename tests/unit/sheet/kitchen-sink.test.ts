// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DISCIPLINES, canonicalKey } from "@/lib/sheet/names";
import { KNOWN_SECTIONS, readSheet } from "@/lib/sheet/read";
import type { SavedReceipt } from "@/lib/sheet/receipts";
import type { Advantage, Conviction, Discipline, Power, Rite, Sheet, Tracking } from "@/lib/sheet/types";
import { openSheet, sample } from "../../support/samples";

/** One check per field. The type makes a new field an error here until the kitchen sink has it. */
type Checks<T> = { [K in keyof Required<T>]: (value: T) => boolean };
const has = (v: unknown) => v !== null && v !== undefined && v !== "";

const SHEET: Checks<Sheet> = {
  name: (s) => has(s.name),
  clan: (s) => s.clan.key === "tremere",
  predatorType: (s) => has(s.predatorType),
  generation: (s) => s.generation === 11,
  bloodPotency: (s) => s.bloodPotency === 2,
  sire: (s) => has(s.sire),
  concept: (s) => s.concept!.includes('"'),
  ambition: (s) => has(s.ambition),
  desire: (s) => s.desire!.includes("'"),
  notes: (s) => /# .*\n\n- /.test(s.notes!),
  attributes: (s) => new Set(Object.values(s.attributes)).size > 2,
  skills: (s) => new Set(Object.values(s.skills)).size > 2,
  specialties: (s) => Object.values(s.specialties).some((l) => l.length > 1),
  disciplines: (s) => s.disciplines.length === DISCIPLINES.length,
  merits: (s) => s.merits.length > 0,
  backgrounds: (s) => s.backgrounds.length > 0,
  loresheets: (s) => s.loresheets.length > 0,
  flaws: (s) => s.flaws.length > 0,
  convictions: (s) => s.convictions.length > 1,
  tracking: (s) => has(s.tracking),
  extras: (s) => s.extras.some((e) => typeof e.value === "object"),
  receipts: (s) => s.receipts.length > 0,
};
const TRACKING: Checks<Tracking> = {
  hunger: (t) => t.hunger === 2,
  health: (t) => t.health.superficial > 0 && t.health.aggravated > 0 && t.health.max !== t.health.formula,
  willpower: (t) => t.willpower.superficial > 0,
  humanity: (t) => t.humanity.stains > 0,
  experience: (t) => t.experience.earned > 0 && t.experience.spent > 0,
  id: (t) => has(t.id),
};
const DISCIPLINE: Checks<Discipline> = {
  key: (d) => has(d.key),
  label: (d) => has(d.label),
  dots: (d) => d.dots > 0,
  outOfClan: (d) => !d.outOfClan,
  powers: (d) => d.powers.length > 1,
  rituals: (d) => d.rituals.length > 0,
  ceremonies: (d) => d.ceremonies.length > 0,
  formulae: (d) => d.formulae.length > 0,
  method: (d) => has(d.method),
};
const POWER: Checks<Power> = {
  name: (p) => has(p.name),
  level: (p) => has(p.level),
  pool: (p) => has(p.pool),
  rouse: (p) => has(p.rouse),
  requires: (p) => has(p.requires),
  note: (p) => has(p.note),
};
const RITE: Checks<Rite> = { name: (r) => has(r.name), level: (r) => has(r.level), note: (r) => has(r.note) };
const ADVANTAGE: Checks<Advantage> = { name: (a) => has(a.name), dots: (a) => a.dots > 0, from: (a) => has(a.from), note: (a) => has(a.note) };
const CONVICTION: Checks<Conviction> = { conviction: (c) => has(c.conviction), touchstone: (c) => has(c.touchstone) };
const RECEIPT: Checks<SavedReceipt> = {
  no: (r) => r.no > 0,
  time: (r) => has(r.time),
  kind: (r) => has(r.kind),
  input: (r) => has(r.input),
  result: (r) => has(r.result),
  changes: (r) => Object.values(r.changes ?? {}).some(([, after]) => Array.isArray(after)),
  roll: (r) => r.roll?.rerolled === true && r.roll.dice.some((d) => d.hunger && d.surge),
  parts: (r) => (r.parts ?? []).length > 0,
  rouse: (r) => has(r.rouse),
  surge: (r) => has(r.surge),
  rerollOf: (r) => has(r.rerollOf),
  open: (r) => r.open === true,
};

/** The fields no entry of `list` fills. */
const missing = <T,>(checks: Checks<T>, list: readonly T[]) => Object.entries(checks).filter(([, check]) => !list.some((v) => (check as (v: T) => boolean)(v))).map(([k]) => k);

describe("the kitchen sink has every field the format knows", () => {
  const text = sample("kitchen-sink");
  const s = openSheet(text);
  const lists: [string, string[]][] = [
    ["sheet", missing(SHEET, [s])],
    ["tracking", missing(TRACKING, [s.tracking])],
    ["disciplines", missing(DISCIPLINE, s.disciplines)],
    ["powers", missing(POWER, s.disciplines.flatMap((d) => d.powers))],
    ["rites", missing(RITE, s.disciplines.flatMap((d) => [...d.rituals, ...d.ceremonies, ...d.formulae]))],
    ["advantages", missing(ADVANTAGE, [...s.merits, ...s.backgrounds, ...s.loresheets, ...s.flaws])],
    ["convictions", missing(CONVICTION, s.convictions)],
    ["receipts", missing(RECEIPT, s.receipts)],
  ];
  it.each(lists)("%s", (_, unfilled) => expect(unfilled).toEqual([]));

  it("every section, every origin, and nothing unreadable", () => {
    const keys = [...text.matchAll(/^([A-Za-z_]+):/gm)].map((m) => canonicalKey(m[1]));
    for (const section of KNOWN_SECTIONS) expect(keys, section).toContain(section);
    const origins = [...s.merits, ...s.backgrounds, ...s.flaws].map((a) => a.from);
    for (const from of ["predator", "clan_curse", "thin_blood", "play"]) expect(origins).toContain(from);
    const r = readSheet(text);
    expect(r.ok && r.warnings.filter((w) => /bad|unknown|not-a-section|out-of-range/.test(w.code))).toEqual([]);
  });
});
