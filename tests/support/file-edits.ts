/** Every way the app changes a character file, and exactly how the character reads after each. */
import { isDeepStrictEqual } from "node:util";
import { addAdvantage, editAdvantage, removeAdvantage } from "@/lib/sheet/advantage-edits";
import { rebuildDisciplines, readLists } from "@/lib/sheet/disciplines-section";
import * as edit from "@/lib/sheet/edit";
import { addConviction, addSpecialty, removeConviction, removeSpecialty } from "@/lib/sheet/list-edits";
import { DISCIPLINES } from "@/lib/sheet/names";
import type { Discipline, Sheet } from "@/lib/sheet/types";
import { openSheet } from "./samples";

export interface FileEdit {
  /** The exported function it covers. */
  fn: string;
  what: string;
  /** The parts of the sheet that change, as they should read afterwards; every other part stays as it was. */
  want: (before: Sheet) => Partial<Sheet>;
  /** Parts that may read differently because they follow from this one; their own lines must stay as written. */
  follows?: Partial<Record<keyof Sheet, string>>;
  /** Null when this character has nothing to edit that way. */
  run: (text: string, sheet: Sheet) => string | null;
  /** Its entry goes, so a comment on that entry may go with it. */
  removes?: true;
}

const SECTIONS = ["merits", "backgrounds", "loresheets", "flaws"] as const;
const STORY = { concept: "concept", sire: "sire", ambition: "ambition", desire: "desire", predator_type: "predatorType" } as const;
/** The first name that appears once, whatever its capitals. */
const single = (list: { name: string }[]) => list.find((a) => list.filter((b) => b.name.toLowerCase() === a.name.toLowerCase()).length === 1)?.name;

const TEXT = 'It\'s "new": # text';

const tracking = (s: Sheet, change: Partial<Sheet["tracking"]>): Partial<Sheet> => ({ tracking: { ...s.tracking, ...change } });
const discipline = (s: Sheet, key: string, change: Partial<Discipline> | ((d: Discipline) => Partial<Discipline>)) =>
  s.disciplines.map((d) => (d.key === key ? { ...d, ...(typeof change === "function" ? change(d) : change) } : d));
/** The rebuilt section's fixed layout: the 12 in list order, then any others as they were; in a list, by level, unknown ones last. */
const inOrder = (list: Discipline[]) => {
  const place = (d: Discipline) => (DISCIPLINES.includes(d.key) ? DISCIPLINES.indexOf(d.key) : DISCIPLINES.length);
  const byLevel = <T extends { level: number | null }>(l: T[]) => [...l].sort((a, b) => (a.level ?? 99) - (b.level ?? 99));
  return [...list]
    .sort((a, b) => place(a) - place(b))
    .map((d) => ({ ...d, powers: byLevel(d.powers), rituals: byLevel(d.rituals), ceremonies: byLevel(d.ceremonies), formulae: byLevel(d.formulae) }));
};
/** A Thin-blood's predator type is ignored, whatever the file says. */
const story = (s: Sheet, part: keyof Sheet, value: string | null): Partial<Sheet> => ({ [part]: part === "predatorType" && s.clan.kind === "thin-blood" ? null : value });

/** Health is Stamina + 3; a maximum that differed from that stays. */
function stamina4(s: Sheet): Partial<Sheet> {
  const { health } = s.tracking;
  const max = health.max === health.formula ? 7 : health.max;
  return { attributes: { ...s.attributes, stamina: 4 }, ...tracking(s, { health: { ...health, max, formula: 7 } }) };
}

/** A clan changes which of the 12 Disciplines are out of clan, and nothing else about them. */
function banuHaqim(s: Sheet): Partial<Sheet> {
  const own = ["blood_sorcery", "celerity", "obfuscate"];
  const disciplines = s.disciplines.map((d) => ({ ...d, outOfClan: DISCIPLINES.includes(d.key) && !own.includes(d.key) }));
  return { clan: { label: "Banu Haqim", key: "banu_haqim", kind: "clan" }, disciplines };
}

function withoutFirstSpecialty(s: Sheet): Partial<Sheet> {
  const hit = Object.entries(s.specialties).find(([, l]) => l.length > 0);
  if (!hit) return {};
  const { [hit[0]]: list, ...others } = s.specialties;
  return { specialties: list.length > 1 ? { ...others, [hit[0]]: list.slice(1) } : others };
}

export const FILE_EDITS: readonly FileEdit[] = [
  { fn: "setTracked", what: "Hunger", want: (s) => tracking(s, { hunger: 4 }), run: (t) => edit.setTracked(t, "hunger", 4) },
  { fn: "setTracked", what: "stains", want: (s) => tracking(s, { humanity: { rating: 6, stains: 2 } }), run: (t) => edit.setTracked(edit.setTracked(t, "humanity.rating", 6), "humanity.stains", 2) },
  { fn: "setTracked", what: "experience", want: (s) => tracking(s, { experience: { earned: 44, spent: 9 } }), run: (t) => edit.setTracked(edit.setTracked(t, "experience.earned", 44), "experience.spent", 9) },
  { fn: "setTrack", what: "Health damage", want: (s) => tracking(s, { health: { ...s.tracking.health, superficial: 1, aggravated: 2 } }), run: (t) => edit.setTrack(t, "health", { superficial: 1, aggravated: 2 }) },
  { fn: "setTrackMax", what: "Willpower maximum", want: (s) => tracking(s, { willpower: { ...s.tracking.willpower, max: 8 } }), run: (t) => edit.setTrackMax(t, "willpower", 8) },
  { fn: "setTrait", what: "Stamina", want: stamina4, run: (t) => edit.setTrait(t, "attributes", "stamina", 4) },
  { fn: "setTrait", what: "Wits", want: (s) => ({ attributes: { ...s.attributes, wits: 4 } }), run: (t) => edit.setTrait(t, "attributes", "wits", 4) },
  { fn: "setTrait", what: "Animal Ken", want: (s) => ({ skills: { ...s.skills, animal_ken: 3 } }), run: (t) => edit.setTrait(t, "skills", "animal_ken", 3) },
  { fn: "setDisciplineDots", what: "Fortitude", want: (s) => ({ disciplines: discipline(s, "fortitude", { dots: 3 }) }), run: (t) => edit.setDisciplineDots(t, "fortitude", 3) },
  { fn: "setClan", what: "Banu Haqim", want: banuHaqim, follows: { predatorType: "predator_type", bloodPotency: "blood_potency" }, run: (t) => edit.setClan(t, "Banu Haqim") },
  { fn: "setBloodPotency", what: "3", want: () => ({ bloodPotency: 3 }), run: (t) => edit.setBloodPotency(t, 3) },
  { fn: "setGeneration", what: "10", want: () => ({ generation: 10 }), follows: { bloodPotency: "blood_potency" }, run: (t) => edit.setGeneration(t, 10) },
  { fn: "setGeneration", what: "none", want: () => ({ generation: null }), follows: { bloodPotency: "blood_potency" }, run: (t) => edit.setGeneration(t, null) },
  { fn: "setNotes", what: "three lines", want: () => ({ notes: "One: # not a comment\n\n- two\n" }), run: (t) => edit.setNotes(t, "One: # not a comment\n\n- two\n") },
  ...(Object.keys(STORY) as (keyof typeof STORY)[]).flatMap((field): FileEdit[] => [
    { fn: "setStoryText", what: field, want: (s) => story(s, STORY[field], TEXT), run: (t) => edit.setStoryText(t, field, TEXT) },
    { fn: "removeStoryKey", what: field, want: (s) => story(s, STORY[field], null), run: (t) => edit.removeStoryKey(t, field), removes: true },
  ]),
  { fn: "ensureId", what: "a missing id", want: (s) => tracking(s, { id: s.tracking.id ?? "kk-abc123" }), run: (t) => edit.ensureId(t, () => "kk-abc123").text },
  { fn: "writeId", what: "a new id", want: (s) => tracking(s, { id: "kk-abc123" }), run: (t) => edit.writeId(t, "kk-abc123") },
  { fn: "addSpecialty", what: "Craft", want: (s) => ({ specialties: { ...s.specialties, craft: [...(s.specialties.craft ?? []), "Locks: old"] } }), run: (t) => addSpecialty(t, "craft", "Locks: old") },
  {
    fn: "removeSpecialty",
    what: "the first",
    want: withoutFirstSpecialty,
    removes: true,
    run: (t, s) => {
      const hit = Object.entries(s.specialties).find(([, l]) => l.length > 0);
      return hit ? removeSpecialty(t, hit[0], hit[1][0]) : null;
    },
  },
  { fn: "addConviction", what: "with a Touchstone", want: (s) => ({ convictions: [...s.convictions, { conviction: "Never: lie", touchstone: "Ada # 2" }] }), run: (t) => addConviction(t, "Never: lie", "Ada # 2") },
  { fn: "removeConviction", what: "the first", want: (s) => ({ convictions: s.convictions.slice(1) }), removes: true, run: (t, s) => (s.convictions.length ? removeConviction(t, 0) : null) },
  ...SECTIONS.flatMap((section): FileEdit[] => [
    { fn: "addAdvantage", what: section, want: (s) => ({ [section]: [...s[section], { name: "Brand: New", dots: 2, from: "play", note: "a, b" }] }), run: (t) => addAdvantage(t, section, { name: "Brand: New", dots: 2, note: "a, b", from: "play" }) },
    {
      fn: "editAdvantage",
      what: section,
      want: (s) => ({ [section]: s[section].map((a) => (a.name === single(s[section]) ? { ...a, name: "Renamed (Twice)", dots: 5 } : a)) }),
      run: (t, s) => {
        const name = single(s[section]);
        return name === undefined ? null : editAdvantage(t, section, name, { name: "Renamed (Twice)", dots: 5 });
      },
    },
    {
      fn: "removeAdvantage",
      what: section,
      want: (s) => ({ [section]: s[section].filter((a) => a.name !== single(s[section])) }),
      removes: true,
      run: (t, s) => {
        const name = single(s[section]);
        return name === undefined ? null : removeAdvantage(t, section, name);
      },
    },
  ]),
  {
    fn: "rebuildDisciplines",
    what: "a power",
    want: (s) => ({
      disciplines: inOrder(
        discipline(s, "potence", (d) => ({ dots: 2, powers: [...d.powers, { name: "Lethal Body", level: 1, pool: null, rouse: null, requires: null, note: "a: b" }] })),
      ),
    }),
    run: (t) => rebuildDisciplines(t, { potence: { dots: 2, lists: { powers: [...readLists(t)["potence.powers"], { name: "Lethal Body", level: 1, note: "a: b" }] } } }),
  },
];

/** Comments outside the two sections the app rewrites whole. */
export function comments(text: string): string[] {
  const kept: string[] = [];
  let section = "";
  let block = -1;
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const indent = line.length - line.trimStart().length;
    if (block >= 0 && (line.trim() === "" || indent > block)) continue; // the text of a | or > value
    block = -1;
    const key = /^([^\s#][^:]*):/.exec(line);
    if (key) section = key[1].trim().toLowerCase();
    if (/:\s*[|>][-+\d]*\s*(#.*)?$/.test(line)) block = indent;
    if (section === "disciplines" || section === "receipts") continue;
    const bare = line.replace(/"(?:[^"\\]|\\.)*"|(?<=[:[{,]\s*|-\s+)'(?:[^']|'')*'/g, "");
    const hash = /(?:^|\s)(#.*)$/.exec(bare);
    if (hash) kept.push(hash[1]);
  }
  return kept;
}

const lineOf = (text: string, key: string) => new RegExp(`^${key}[ \\t]*:.*$`, "im").exec(text)?.[0];

/** What is wrong with `after`, given the edit that made it from `before`; empty when nothing is. */
export function damage(before: string, after: string, e: FileEdit): string[] {
  const [a, b] = [openSheet(before), openSheet(after)];
  const want: Sheet = { ...a, ...e.want(a) };
  const wrong = (Object.keys(a) as (keyof Sheet)[])
    .filter((k) => !e.follows?.[k] && !isDeepStrictEqual(want[k], b[k]))
    .map((k) => `${k} should read ${JSON.stringify(want[k])}, not ${JSON.stringify(b[k])}`);
  for (const key of Object.values(e.follows ?? {})) if (lineOf(before, key) !== lineOf(after, key)) wrong.push(`rewrote ${key}`);
  const left = comments(after);
  const lost = comments(before).filter((c) => {
    const i = left.indexOf(c);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
  if (lost.length > (e.removes ? 1 : 0)) wrong.push(`lost ${lost.join(" | ")}`);
  if (after.startsWith("\uFEFF") !== before.startsWith("\uFEFF")) wrong.push("byte-order mark");
  if (before.includes("\r\n") && /[^\r]\n/.test(after)) wrong.push("line endings");
  if (!before.includes("\r\n") && after.includes("\r")) wrong.push("line endings");
  return wrong.map((w) => `${e.fn} (${e.what}): ${w}`);
}
