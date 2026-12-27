import { isMap, parseDocument } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { done, load } from "./edit";
import { addMapEntry, tidy, yamlText } from "./list-edits";
import { readSheet } from "./read";
import type { AdvantageSection } from "./read-advantages";
import { findPair, keyText } from "./yaml-nodes";

const BOM = "\uFEFF";

function afterPair(body: string, pair: Pair): number {
  const v = pair.value as Node | null;
  const end = v?.range ? v.range[1] : (pair.key as Node).range![1];
  if (end > 0 && body[end - 1] === "\n") return end;
  const nl = body.indexOf("\n", end);
  return nl >= 0 ? nl + 1 : body.length;
}

/** Removes one named entry from merits, backgrounds, loresheets, or flaws, preserving all surrounding YAML. */
export function removeAdvantage(text: string, section: AdvantageSection, name: string): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");

  const bom = text.startsWith(BOM);
  const body = bom ? text.slice(1) : text;
  const doc = parseDocument(body, { version: "1.2", uniqueKeys: true });
  const root = doc.contents;
  if (!isMap(root)) throw new Error(`Cannot read ${section}`);

  const secPair = findPair(root, section);
  if (!secPair || !isMap(secPair.value)) throw new Error(`${name} isn't in ${section}`);
  const secMap = secPair.value as YAMLMap;

  const target = name.trim().toLowerCase();
  const matches = secMap.items.filter((p) => keyText(p).trim().toLowerCase() === target);
  if (matches.length === 0) throw new Error(`${name} isn't in ${section}`);
  if (matches.length > 1) throw new Error(`${name} appears more than once in ${section}`);

  const pair = matches[0];
  let nextBody: string;

  if (secMap.flow) {
    const idx = secMap.items.indexOf(pair);
    if (secMap.items.length === 1) {
      nextBody = body.slice(0, secMap.range![0] + 1) + body.slice(secMap.range![1] - 1);
    } else if (idx === 0) {
      const from = (pair.key as Node).range![0];
      const to = (secMap.items[1].key as Node).range![0];
      nextBody = body.slice(0, from) + body.slice(to);
    } else {
      const prev = secMap.items[idx - 1];
      const prevEnd = ((prev.value ?? prev.key) as Node).range![1];
      const comma = body.indexOf(",", prevEnd);
      if (comma < 0) throw new Error(`${name} in ${section} can't be removed safely`);
      const pairEnd = ((pair.value ?? pair.key) as Node).range![1];
      nextBody = body.slice(0, comma) + body.slice(pairEnd);
    }
  } else {
    const keyStart = (pair.key as Node).range![0];
    const lineStart = body.lastIndexOf("\n", keyStart - 1) + 1;
    const end = afterPair(body, pair);
    nextBody = body.slice(0, lineStart) + body.slice(end);
  }

  const out = (bom ? BOM : "") + nextBody;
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
