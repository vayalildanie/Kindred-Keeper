import { isMap } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { done, load, splice, writePath, type Source } from "./edit";
import { ADVANTAGE_DOTS_MAX } from "./limits";
import { addMapEntry, cutMapEntry, sectionPair, tidy, yamlText } from "./list-edits";
import { readSheet } from "./read";
import type { AdvantageSection } from "./read-advantages";
import { keyText } from "./yaml-nodes";

const clampDots = (n: number) => Math.min(ADVANTAGE_DOTS_MAX, Math.max(1, Math.round(n)));

/** The one entry called `name` (whatever the capitals), with its section. Throws when there is none, or more than one. */
function entryNamed(s: Source, section: AdvantageSection, name: string): { map: YAMLMap; pair: Pair } {
  const map = sectionPair(s, section)?.value;
  if (!isMap(map)) throw new Error(`${name} isn't in ${section}`);
  const target = name.trim().toLowerCase();
  const matches = map.items.filter((p) => keyText(p).trim().toLowerCase() === target);
  if (matches.length === 0) throw new Error(`${name} isn't in ${section}`);
  if (matches.length > 1) throw new Error(`${name} appears more than once in ${section}`);
  return { map, pair: matches[0] };
}

/** Removes one named entry from merits, backgrounds, loresheets, or flaws, preserving all surrounding YAML. */
export function removeAdvantage(text: string, section: AdvantageSection, name: string): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");

  const s = load(text);
  const { map, pair } = entryNamed(s, section, name);
  cutMapEntry(s, section, map, pair);
  const out = done(s);
  const after = readSheet(out);
  if (!after.ok || after.sheet[section].length !== before.sheet[section].length - 1) {
    throw new Error(`${name} in ${section} can't be removed safely`);
  }
  return out;
}

export interface NewAdvantage {
  name: string;
  dots: number;
  /** "" for none. */
  note: string;
  /** "play" for one added while spending experience, "thin_blood" for a thin-blood's own merit or flaw (1.14). */
  from: "play" | "thin_blood" | null;
}

/**
 * Adds a merit, background, loresheet or flaw (1.13) as the section's last entry: "Haven: 2", or on one line with its
 * origin and note. Throws when the name is there already (whatever the capitals), or when anything else would change.
 */
export function addAdvantage(text: string, section: AdvantageSection, entry: NewAdvantage): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");
  const name = tidy(entry.name);
  const note = tidy(entry.note) || null;
  const dots = clampDots(entry.dots);
  const { from } = entry;
  if (!name) throw new Error("An advantage needs a name");
  if (before.sheet[section].some((a) => a.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} is already in ${section}`);

  const fields = [`dots: ${dots}`, ...(from ? [`from: ${from}`] : []), ...(note ? [`note: ${yamlText(note)}`] : [])];
  const s = load(text);
  addMapEntry(s, section, `${yamlText(name)}: ${fields.length > 1 ? `{ ${fields.join(", ")} }` : dots}`);
  const out = done(s);

  const after = readSheet(out);
  const expected = { ...before.sheet, [section]: [...before.sheet[section], { name, dots, from, note }] };
  if (!after.ok || JSON.stringify(after.sheet) !== JSON.stringify(expected)) throw new Error(`${section} can't be edited safely`);
  return out;
}

/**
 * Changes an entry's name, its dots, or both, in place (1.14): its note, origin, comments and spot in the list stay.
 * Throws when the new name is blank or another entry's, or when anything else would change.
 */
export function editAdvantage(text: string, section: AdvantageSection, name: string, change: { name?: string; dots?: number }): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");
  const s = load(text);
  const { map, pair } = entryNamed(s, section, name);
  const list = before.sheet[section];
  const at = map.items.indexOf(pair);
  const next = {
    ...list[at],
    ...(change.name !== undefined ? { name: tidy(change.name) } : {}),
    ...(change.dots !== undefined ? { dots: clampDots(change.dots) } : {}),
  };
  if (!next.name) throw new Error("An advantage needs a name");
  if (list.some((a, i) => i !== at && a.name.toLowerCase() === next.name.toLowerCase())) throw new Error(`${next.name} is already in ${section}`);

  if (change.dots !== undefined) writePath(s, [section, keyText(pair), ...(isMap(pair.value) ? ["dots"] : [])], String(next.dots), pair);
  if (change.name !== undefined) {
    const [from, to] = (entryNamed(s, section, name).pair.key as Node).range!;
    splice(s, from, to - from, yamlText(next.name));
  }
  const out = done(s);
  const after = readSheet(out);
  const expected = { ...before.sheet, [section]: list.map((a, i) => (i === at ? next : a)) };
  if (!after.ok || JSON.stringify(after.sheet) !== JSON.stringify(expected)) throw new Error(`${name} in ${section} can't be edited safely`);
  return out;
}
