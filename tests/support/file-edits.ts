/** Every way the app changes a character file, and what each may touch. */
import { addAdvantage, editAdvantage, removeAdvantage } from "@/lib/sheet/advantage-edits";
import { rebuildDisciplines, readLists } from "@/lib/sheet/disciplines-section";
import * as edit from "@/lib/sheet/edit";
import { addConviction, addSpecialty, removeConviction, removeSpecialty } from "@/lib/sheet/list-edits";
import type { Sheet } from "@/lib/sheet/types";
import { openSheet } from "./samples";

export interface FileEdit {
  /** The exported function it covers. */
  fn: string;
  what: string;
  /** The parts of the sheet it may change. */
  parts: (keyof Sheet)[];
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

export const FILE_EDITS: readonly FileEdit[] = [
  { fn: "setTracked", what: "Hunger", parts: ["tracking"], run: (t) => edit.setTracked(t, "hunger", 4) },
  { fn: "setTracked", what: "stains", parts: ["tracking"], run: (t) => edit.setTracked(edit.setTracked(t, "humanity.rating", 6), "humanity.stains", 2) },
  { fn: "setTracked", what: "experience", parts: ["tracking"], run: (t) => edit.setTracked(edit.setTracked(t, "experience.earned", 44), "experience.spent", 9) },
  { fn: "setTrack", what: "Health damage", parts: ["tracking"], run: (t) => edit.setTrack(t, "health", { superficial: 1, aggravated: 2 }) },
  { fn: "setTrackMax", what: "Willpower maximum", parts: ["tracking"], run: (t) => edit.setTrackMax(t, "willpower", 8) },
  { fn: "setTrait", what: "Stamina", parts: ["attributes", "tracking"], run: (t) => edit.setTrait(t, "attributes", "stamina", 4) },
  { fn: "setTrait", what: "Wits", parts: ["attributes"], run: (t) => edit.setTrait(t, "attributes", "wits", 4) },
  { fn: "setTrait", what: "Animal Ken", parts: ["skills"], run: (t) => edit.setTrait(t, "skills", "animal_ken", 3) },
  { fn: "setDisciplineDots", what: "Fortitude", parts: ["disciplines"], run: (t) => edit.setDisciplineDots(t, "fortitude", 3) },
  { fn: "setClan", what: "Banu Haqim", parts: ["clan", "disciplines"], follows: { predatorType: "predator_type", bloodPotency: "blood_potency" }, run: (t) => edit.setClan(t, "Banu Haqim") },
  { fn: "setBloodPotency", what: "3", parts: ["bloodPotency"], run: (t) => edit.setBloodPotency(t, 3) },
  { fn: "setGeneration", what: "10", parts: ["generation"], follows: { bloodPotency: "blood_potency" }, run: (t) => edit.setGeneration(t, 10) },
  { fn: "setGeneration", what: "none", parts: ["generation"], follows: { bloodPotency: "blood_potency" }, run: (t) => edit.setGeneration(t, null) },
  { fn: "setNotes", what: "three lines", parts: ["notes"], run: (t) => edit.setNotes(t, "One: # not a comment\n\n- two\n") },
  ...(Object.keys(STORY) as (keyof typeof STORY)[]).flatMap((field): FileEdit[] => [
    { fn: "setStoryText", what: field, parts: [STORY[field]], run: (t) => edit.setStoryText(t, field, 'It\'s "new": # text') },
    { fn: "removeStoryKey", what: field, parts: [STORY[field]], run: (t) => edit.removeStoryKey(t, field), removes: true },
  ]),
  { fn: "ensureId", what: "a missing id", parts: ["tracking"], run: (t) => edit.ensureId(t, () => "kk-abc123").text },
  { fn: "writeId", what: "a new id", parts: ["tracking"], run: (t) => edit.writeId(t, "kk-abc123") },
  { fn: "addSpecialty", what: "Craft", parts: ["specialties"], run: (t) => addSpecialty(t, "craft", "Locks: old") },
  {
    fn: "removeSpecialty",
    what: "the first",
    parts: ["specialties"],
    removes: true,
    run: (t, s) => {
      const hit = Object.entries(s.specialties).find(([, l]) => l.length > 0);
      return hit ? removeSpecialty(t, hit[0], hit[1][0]) : null;
    },
  },
  { fn: "addConviction", what: "with a Touchstone", parts: ["convictions"], run: (t) => addConviction(t, "Never: lie", "Ada # 2") },
  { fn: "removeConviction", what: "the first", parts: ["convictions"], removes: true, run: (t, s) => (s.convictions.length ? removeConviction(t, 0) : null) },
  ...SECTIONS.flatMap((section): FileEdit[] => [
    { fn: "addAdvantage", what: section, parts: [section], run: (t) => addAdvantage(t, section, { name: "Brand: New", dots: 2, note: "a, b", from: "play" }) },
    {
      fn: "editAdvantage",
      what: section,
      parts: [section],
      run: (t, s) => {
        const name = single(s[section]);
        return name === undefined ? null : editAdvantage(t, section, name, { name: "Renamed (Twice)", dots: 5 });
      },
    },
    {
      fn: "removeAdvantage",
      what: section,
      parts: [section],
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
    parts: ["disciplines"],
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
  const wrong = (Object.keys(a) as (keyof Sheet)[])
    .filter((k) => !e.parts.includes(k) && !e.follows?.[k] && JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) => `changed ${k}`);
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
