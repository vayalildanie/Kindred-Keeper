import { isMap, parseDocument } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { canonicalKey } from "./names";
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
