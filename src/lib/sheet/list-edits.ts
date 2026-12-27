/**
 * Adds and removes one specialty or conviction in a character's YAML text (1.13). `advantage-edits.ts` shares its helpers.
 *
 * Like `edit.ts`, these splice the source, so everything they don't touch stays byte for byte. Each one re-reads its
 * result and refuses it unless the whole sheet reads as before with only that entry changed.
 */
import { isMap, isScalar, isSeq, parseDocument } from "yaml";
import type { Node, Pair, YAMLMap, YAMLSeq } from "yaml";
import { afterLine, afterPair, columnOf, done, insertSection, load, splice, type Source } from "./edit";
import { canonicalKey } from "./names";
import { readSheet } from "./read";
import type { Conviction, Sheet } from "./types";
import { findPair, keyText, textOf } from "./yaml-nodes";

const unsafe = (section: string) => new Error(`${section} can't be edited safely`);

/** Cuts text out of a list or map written over several lines, unless a comment would go with it. */
function cut(s: Source, section: string, from: number, to: number): void {
  const old = s.text.slice(from, to);
  if (old.includes("\n") && old.includes("#")) throw unsafe(section);
  splice(s, from, to - from, "");
}
const fold = (s: string) => s.toLowerCase();

/** Typed text on one line: outer spaces trimmed, inner runs of spaces and line breaks made one space. */
export const tidy = (v: string) => v.trim().replace(/\s+/g, " ");

/** A value as YAML, for any place in the file: as it is where that reads back exactly, else in double quotes. */
export function yamlText(v: string): string {
  const doc = parseDocument(`[${v}]`, { version: "1.2" });
  const list = doc.contents;
  const one = isSeq(list) && list.items.length === 1 ? list.items[0] : null;
  const plain = doc.errors.length === 0 && doc.warnings.length === 0 && !doc.comment && isScalar(one) && one.value === v;
  return plain ? v : JSON.stringify(v);
}

function sheetOf(text: string): Sheet {
  const r = readSheet(text);
  if (!r.ok) throw new Error("This file doesn't open, so it can't be edited");
  return r.sheet;
}

/** The section's pair in a freshly parsed document. */
export function sectionPair(s: Source, section: string): Pair | undefined {
  return findPair(parseDocument(s.text, { version: "1.2", uniqueKeys: true }).contents, section);
}

const isBlank = (v: unknown) => v === null || v === undefined || (isScalar(v) && v.value === null);
const range = (n: unknown) => (n as Node).range!;
const colonOf = (s: Source, pair: Pair) => s.text.indexOf(":", range(pair.key)[1]);
const lineStart = (s: Source, at: number) => s.text.lastIndexOf("\n", at - 1) + 1;

/** Takes out a written null (`~`), so the value is really blank. */
function clearNull(s: Source, pair: Pair): void {
  const v = pair.value as Node | null;
  if (v?.range && v.range[1] > v.range[0]) splice(s, v.range[0], v.range[1] - v.range[0], "");
}

/** Writes `lines` at the start of a line, with the file's line endings. */
const putLines = (s: Source, at: number, lines: string[]) => splice(s, at, 0, lines.map((l) => l + s.eol).join(""));

/** Writes `lines` right under the line a blank section's key is on; comments on and below it stay. */
function fillBlank(s: Source, pair: Pair, lines: (indent: string) => string[]): void {
  clearNull(s, pair);
  putLines(s, afterLine(s, range(pair.key)[1]), lines(" ".repeat(columnOf(s.text, range(pair.key)[0]) + 2)));
}

/** Removes item `i` of a list or map in brackets, with its comma. */
function cutFlowItem(s: Source, section: string, spans: [number, number][], i: number, container: Node): void {
  if (spans.length === 1) {
    cut(s, section, container.range![0] + 1, container.range![1] - 1);
  } else if (i === 0) {
    cut(s, section, spans[0][0], spans[1][0]);
  } else {
    cut(s, section, s.text.indexOf(",", spans[i - 1][1]), spans[i][1]);
  }
}

const itemSpans = (seq: YAMLSeq) => seq.items.map((n): [number, number] => [range(n)[0], range(n)[1]]);

/** Removes item `i` of a list, in either shape. */
function cutItem(s: Source, section: string, seq: YAMLSeq, i: number): void {
  if (seq.flow) return cutFlowItem(s, section, itemSpans(seq), i, seq);
  const from = lineStart(s, range(seq.items[i])[0]);
  splice(s, from, afterLine(s, range(seq.items[i])[1]) - from, "");
}

/** Removes one entry of a map, in either shape. */
export function cutMapEntry(s: Source, section: string, map: YAMLMap, pair: Pair): void {
  if (map.flow) {
    const spans = map.items.map((p): [number, number] => [range(p.key)[0], range(p.value ?? p.key)[1]]);
    return cutFlowItem(s, section, spans, map.items.indexOf(pair), map);
  }
  const from = lineStart(s, range(pair.key)[0]);
  splice(s, from, afterPair(s, pair) - from, "");
}

/** Adds one line of text to a list, in either shape. */
function addItem(s: Source, seq: YAMLSeq, lines: (indent: string) => string[], flow: string): void {
  const last = seq.items[seq.items.length - 1];
  if (!seq.flow) return putLines(s, afterLine(s, range(last)[1]), lines(" ".repeat(columnOf(s.text, range(seq)[0]))));
  if (last) splice(s, range(last)[1], 0, `, ${flow}`);
  else splice(s, range(seq)[0] + 1, 0, flow);
}

/** Adds `line` ("craft: [Sewing]") to a section of `name: value` lines in any shape, or makes the section. */
export function addMapEntry(s: Source, section: string, line: string): void {
  const pair = sectionPair(s, section);
  if (!pair) {
    s.text = load(insertSection(s.text, section, `${section}:\n  ${line}\n`)).text;
  } else if (isBlank(pair.value)) {
    fillBlank(s, pair, (indent) => [indent + line]);
  } else if (isMap(pair.value)) {
    const map = pair.value as YAMLMap;
    const last = map.items[map.items.length - 1];
    if (!map.flow) putLines(s, afterPair(s, last), [" ".repeat(columnOf(s.text, range(map.items[0].key)[0])) + line]);
    else if (last) splice(s, range(last.value ?? last.key)[1], 0, `, ${line}`);
    else {
      cut(s, section, range(map)[0] + 1, range(map)[1] - 1);
      splice(s, range(map)[0] + 1, 0, ` ${line} `);
    }
  } else throw unsafe(section);
}

// ---- Specialties ---------------------------------------------------------------

/** The result, once it reads as `before` with this Skill's specialties set to `list`. */
function checkedSpecialties(s: Source, before: Sheet, skill: string, list: string[]): string {
  const text = done(s);
  const after = readSheet(text);
  const flat = (sheet: Sheet, all: Record<string, string[]>) =>
    JSON.stringify({ ...sheet, specialties: Object.entries(all).filter(([, v]) => v.length > 0).sort(([a], [b]) => (a < b ? -1 : 1)) });
  if (!after.ok || flat(after.sheet, after.sheet.specialties) !== flat(before, { ...before.specialties, [skill]: list })) throw unsafe("specialties");
  return text;
}

export function addSpecialty(text: string, skill: string, name: string): string {
  const value = tidy(name);
  const key = canonicalKey(skill);
  const before = sheetOf(text);
  const owned = before.specialties[key] ?? [];
  if (!value || owned.some((o) => fold(o) === fold(value))) return text;
  const s = load(text);
  const section = sectionPair(s, "specialties")?.value;
  const pair = findPair(section, key);
  if (pair) addToSkill(s, pair, value);
  else addMapEntry(s, "specialties", `${key}: [${yamlText(value)}]`);
  return checkedSpecialties(s, before, key, [...owned, value]);
}

function addToSkill(s: Source, pair: Pair, value: string): void {
  const v = pair.value;
  const item = yamlText(value);
  if (isBlank(v)) {
    clearNull(s, pair);
    splice(s, colonOf(s, pair) + 1, 0, ` [${item}]`);
  } else if (isSeq(v)) {
    addItem(s, v, (indent) => [`${indent}- ${item}`], item);
  } else if (isScalar(v) && !String(v.type).startsWith("BLOCK")) {
    splice(s, range(v)[0], range(v)[1] - range(v)[0], `[${yamlText(textOf(v) ?? "")}, ${item}]`);
  } else throw unsafe("specialties");
}

export function removeSpecialty(text: string, skill: string, name: string): string {
  const key = canonicalKey(skill);
  const target = fold(tidy(name));
  const before = sheetOf(text);
  const owned = before.specialties[key] ?? [];
  const at = owned.findIndex((o) => fold(tidy(o)) === target);
  if (at < 0) throw new Error(`${tidy(name)} isn't in specialties`);
  const s = load(text);
  const map = sectionPair(s, "specialties")!.value as YAMLMap;
  const pair = findPair(map, key)!;

  if (owned.length > 1 && isSeq(pair.value)) {
    cutItem(s, "specialties", pair.value, pair.value.items.findIndex((n) => textOf(n) === owned[at]));
  } else cutMapEntry(s, "specialties", map, pair);
  return checkedSpecialties(s, before, key, owned.filter((_o, i) => i !== at));
}

// ---- Convictions ---------------------------------------------------------------

function convictionLines({ conviction, touchstone }: Conviction, indent: string): string[] {
  if (!touchstone) return [`${indent}- ${yamlText(conviction)}`];
  return [`${indent}- conviction: ${yamlText(conviction)}`, `${indent}  touchstone: ${yamlText(touchstone)}`];
}

function checkedConvictions(s: Source, before: Sheet, convictions: Conviction[]): string {
  const text = done(s);
  const after = readSheet(text);
  if (!after.ok || JSON.stringify(after.sheet) !== JSON.stringify({ ...before, convictions })) throw unsafe("convictions");
  return text;
}

/** Takes out a value that isn't a list with dashes, keeping a comment after it. Refuses when a comment is inside. */
function clearValue(s: Source, pair: Pair): void {
  const v = pair.value;
  const from = colonOf(s, pair) + 1;
  let to = range(v)[1];
  while (to > from && /\s/.test(s.text[to - 1])) to--;
  const items = isSeq(v) ? v.items : [v];
  const extra = items.some((n) => isMap(n) && n.items.some((p) => !["conviction", "touchstone"].includes(canonicalKey(keyText(p)))));
  if (extra) throw unsafe("convictions");
  cut(s, "convictions", from, to);
}

export function addConviction(text: string, conviction: string, touchstone: string): string {
  const added: Conviction = { conviction: tidy(conviction), touchstone: tidy(touchstone) || null };
  if (!added.conviction) return text;
  const before = sheetOf(text);
  const s = load(text);
  const pair = sectionPair(s, "convictions");
  const lines = (indent: string) => convictionLines(added, indent);

  if (!pair) s.text = load(insertSection(text, "convictions", ["convictions:", ...lines("  "), ""].join("\n"))).text;
  else if (isBlank(pair.value)) fillBlank(s, pair, lines);
  else if (isSeq(pair.value) && !pair.value.flow) addItem(s, pair.value, lines, "");
  else {
    clearValue(s, pair);
    putLines(s, afterLine(s, colonOf(s, pair)), [...before.convictions, added].flatMap((c) => convictionLines(c, "  ")));
  }
  return checkedConvictions(s, before, [...before.convictions, added]);
}

/** Removes conviction number `index`, counted as the sheet shows them. */
export function removeConviction(text: string, index: number): string {
  const before = sheetOf(text);
  if (!before.convictions[index]) throw new Error("That conviction isn't in the file");
  const s = load(text);
  const pair = sectionPair(s, "convictions")!;
  const list = pair.value;
  if (isSeq(list)) {
    // Blank items aren't shown, so the sheet's count skips them.
    const shown = list.items.map((n, i) => ({ i, text: textOf(isMap(n) ? findPair(n, "conviction")?.value : n) })).filter((x) => x.text !== null);
    cutItem(s, "convictions", list, shown[index].i);
  } else clearValue(s, pair);
  return checkedConvictions(s, before, before.convictions.filter((_c, i) => i !== index));
}
