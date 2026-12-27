import { isMap } from "yaml";
import { done, load } from "./edit";
import { addMapEntry, cutMapEntry, sectionPair, tidy, yamlText } from "./list-edits";
import { readSheet } from "./read";
import type { AdvantageSection } from "./read-advantages";
import { keyText } from "./yaml-nodes";

/** Removes one named entry from merits, backgrounds, loresheets, or flaws, preserving all surrounding YAML. */
export function removeAdvantage(text: string, section: AdvantageSection, name: string): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");

  const s = load(text);
  const secMap = sectionPair(s, section)?.value;
  if (!isMap(secMap)) throw new Error(`${name} isn't in ${section}`);

  const target = name.trim().toLowerCase();
  const matches = secMap.items.filter((p) => keyText(p).trim().toLowerCase() === target);
  if (matches.length === 0) throw new Error(`${name} isn't in ${section}`);
  if (matches.length > 1) throw new Error(`${name} appears more than once in ${section}`);

  cutMapEntry(s, section, secMap, matches[0]);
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
  /** "play" for one added while spending experience: it doesn't count toward the creation dots. */
  from: "play" | null;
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
  const dots = Math.min(5, Math.max(1, Math.round(entry.dots)));
  const { from } = entry;
  if (!name) throw new Error("An advantage needs a name");
  if (before.sheet[section].some((a) => a.name.toLowerCase() === name.toLowerCase())) throw new Error(`${name} is already in ${section}`);

  const fields = [`dots: ${dots}`, ...(from ? [`from: ${from}`] : []), ...(note ? [`note: ${yamlText(note)}`] : [])];
  const s = load(text);
  addMapEntry(s, section, `${yamlText(name)}: ${fields.length > 1 ? `{ ${fields.join(", ")} }` : dots}`);
  const out = done(s);

  const after = readSheet(out);
  // The creation totals follow from the entries, so they aren't compared.
  const same = (sheet: typeof before.sheet) => JSON.stringify({ ...sheet, budgets: null });
  const expected = { ...before.sheet, [section]: [...before.sheet[section], { name, dots, from, note }] };
  if (!after.ok || same(after.sheet) !== same(expected)) throw new Error(`${section} can't be edited safely`);
  return out;
}
