/**
 * Comment-preserving edits to a character's YAML text.
 *
 * Edits splice the source text at the node positions the parser reports, so
 * everything the writer typed (comments, spacing, aligned columns, quoting,
 * blank lines, key spelling, BOM and line endings) stays byte for byte; only
 * the edited value changes, or the missing keys are added in canonical form.
 */
import { isMap, isScalar, parseDocument, stringify } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { canonicalKey } from "./names";
import { KNOWN_SECTIONS, readSheet } from "./read";
import { healthFormula, isValidId, willpowerFormula } from "./read-tracking";

const BOM = "﻿";

export type TrackedField = "hunger" | "humanity.rating" | "humanity.stains" | "experience.earned" | "experience.spent";
export type TrackName = "health" | "willpower";
export type StoryField = "concept" | "sire" | "ambition" | "desire";
export type StoryScalarField = StoryField | "predator_type";

export interface Source {
  text: string; // without BOM
  bom: boolean;
  eol: string;
}

export function load(text: string): Source {
  if (!readSheet(text).ok) throw new Error("This file doesn't open, so it can't be edited");
  const bom = text.startsWith(BOM);
  const body = bom ? text.slice(1) : text;
  return { text: body, bom, eol: body.includes("\r\n") ? "\r\n" : "\n" };
}

export const done = (s: Source) => (s.bom ? BOM : "") + s.text;

export function splice(s: Source, at: number, remove: number, insert: string): void {
  s.text = s.text.slice(0, at) + insert + s.text.slice(at + remove);
}

export function columnOf(text: string, offset: number): number {
  return offset - (text.lastIndexOf("\n", offset - 1) + 1);
}

/** Lines for `path: value` nested under an indent, each child two spaces deeper. */
function blockLines(path: string[], value: string, indent: number): string[] {
  return path.map((k, i) => " ".repeat(indent + 2 * i) + (i === path.length - 1 ? `${k}: ${value}` : `${k}:`));
}

function flowText(path: string[], value: string): string {
  return path.reduceRight((inner, k, i) => (i === path.length - 1 ? `${k}: ${value}` : `${k}: { ${inner} }`), "");
}

const find = (map: YAMLMap, key: string): Pair | undefined =>
  map.items.find((p) => isScalar(p.key) && canonicalKey(String(p.key.value)) === canonicalKey(key));

/** Offset just after the line on which `pair` ends (adds a newline at end of file if needed). */
export function afterPair(s: Source, pair: Pair): number {
  const v = pair.value as Node | null;
  return afterLine(s, v?.range ? v.range[1] : (pair.key as Node).range![1]);
}

/** Offset just after the line that holds `end`, the end of a node (adds a newline at end of file if needed). */
export function afterLine(s: Source, end: number): number {
  // Block maps, lists and | / > scalars already end at the start of the next line.
  if (end > 0 && s.text[end - 1] === "\n") return end;
  const nl = s.text.indexOf("\n", end);
  if (nl >= 0) return nl + 1;
  splice(s, s.text.length, 0, s.eol);
  return s.text.length;
}

/**
 * Replaces a pair's value with `insert`, from just after the key's colon to the
 * end of the old value, keeping the line break that followed it.
 */
function replaceValue(s: Source, pair: Pair, insert: string): void {
  const v = pair.value as Node;
  const from = s.text.indexOf(":", (pair.key as Node).range![1]) + 1;
  let to = Math.max(from, v.range![1]);
  while (to > from && /[ \t\r\n]/.test(s.text[to - 1])) to--;
  splice(s, from, to - from, insert);
}

/** Where a new top-level section goes: after the nearest earlier template section present, else at the end. */
function sectionSlot(s: Source, root: YAMLMap, key: string): number {
  const rank = KNOWN_SECTIONS.indexOf(key);
  let best: Pair | undefined;
  let bestRank = -1;
  for (const p of root.items) {
    const r = KNOWN_SECTIONS.indexOf(canonicalKey(String((p.key as { value?: unknown }).value ?? "")));
    if (r >= 0 && r < rank && r >= bestRank) {
      best = p;
      bestRank = r;
    }
  }
  if (best) return afterPair(s, best);
  return afterPair(s, root.items[root.items.length - 1]);
}

/**
 * Puts a missing top-level section where the template has it. `block` is its whole text, with "\n" line breaks.
 * Indented comments under the section before (the template's examples) stay with that section.
 */
export function insertSection(text: string, key: string, block: string): string {
  const s = load(text);
  const root = parseDocument(s.text, { version: "1.2", uniqueKeys: true }).contents as YAMLMap;
  if (root.flow || find(root, key)) throw new Error(`${key} can't be edited safely`);
  let at = sectionSlot(s, root, key);
  at += /^(?:(?:[ \t]*\r?\n)*[ \t]+#[^\n]*\n)*/.exec(s.text.slice(at))![0].length;
  splice(s, at, 0, block.replace(/\n/g, s.eol));
  return done(s);
}

/**
 * Sets a value at a canonical key path, creating missing maps and keys. `entry` is the pair to use for `path[1]`, for a
 * section where two names read as the same key ("Iron Gullet", "Iron-Gullet").
 */
export function writePath(s: Source, path: string[], value: string, entry?: Pair): void {
  const doc = parseDocument(s.text, { version: "1.2", uniqueKeys: true });
  let map = doc.contents as YAMLMap;
  for (let i = 0; i < path.length; i++) {
    const pair = i === 1 && entry ? entry : find(map, path[i]);
    const rest = path.slice(i + 1);
    const last = rest.length === 0;

    if (!pair) {
      const missing = path.slice(i);
      if (map.flow) {
        const lastItem = map.items[map.items.length - 1];
        const text = flowText(missing, value);
        if (lastItem) splice(s, (lastItem.value as Node).range![1], 0, `, ${text}`);
        else splice(s, map.range![0] + 1, 0, ` ${text} `);
        return;
      }
      if (i === 0) {
        const at = sectionSlot(s, map, missing[0]);
        splice(s, at, 0, blockLines(missing, value, 0).join(s.eol) + s.eol);
        return;
      }
      const indent = columnOf(s.text, (map.items[0].key as Node).range![0]);
      const at = afterPair(s, map.items[map.items.length - 1]);
      splice(s, at, 0, blockLines(missing, value, indent).join(s.eol) + s.eol);
      return;
    }

    const v = pair.value as Node | null;
    if (last) {
      if (v && isScalar(v) && v.range) {
        if (v.value === null && v.range[0] === v.range[1]) {
          // Blank value (`dexterity:`): its node sits at any trailing comment, so write right after the colon.
          const colon = s.text.indexOf(":", (pair.key as Node).range![1]);
          // In a flow map (`{ max: , ... }`) reuse the space already after the colon.
          const inFlow = /^ +[,}]/.test(s.text.slice(colon + 1, colon + 40));
          splice(s, colon + (inFlow ? 2 : 1), 0, inFlow ? value : ` ${value}`);
        } else {
          splice(s, v.range[0], v.range[1] - v.range[0], value);
        }
        return;
      }
      throw new Error(`${path.join(".")} holds a section, not a value`);
    }
    if (v && isMap(v)) {
      map = v;
      continue;
    }
    // A blank (or plain) value where a map is needed: write the map in its place.
    const keyNode = pair.key as Node;
    const indent = columnOf(s.text, keyNode.range![0]) + 2;
    const lines = blockLines(rest, value, indent).join(s.eol);
    if (v?.range && !(isScalar(v) && v.value === null)) {
      replaceValue(s, pair, s.eol + lines);
    } else {
      // Blank: the new lines go after the end of the key's line, so a trailing comment stays put.
      const eolAt = s.text.indexOf("\n", keyNode.range![1]);
      if (eolAt < 0) splice(s, s.text.length, 0, s.eol + lines + s.eol);
      else splice(s, eolAt + 1, 0, lines + s.eol);
    }
    return;
  }
}

/** The number written in the file at a path, or undefined when absent or not a number. */
function writtenNumber(text: string, path: string[]): number | undefined {
  const doc = parseDocument(text.startsWith(BOM) ? text.slice(1) : text, { version: "1.2" });
  let node: unknown = doc.contents;
  for (const k of path) {
    if (!isMap(node)) return undefined;
    node = find(node, k)?.value;
  }
  if (!isScalar(node)) return undefined;
  const n = Number(node.value);
  return node.value !== null && node.value !== "" && Number.isInteger(n) ? n : undefined;
}

export function setTracked(text: string, field: TrackedField, value: number): string {
  const s = load(text);
  writePath(s, ["tracking", ...field.split(".")], String(value));
  return done(s);
}

export function setTrack(text: string, track: TrackName, counts: { superficial: number; aggravated: number }): string {
  const s = load(text);
  writePath(s, ["tracking", track, "superficial"], String(counts.superficial));
  writePath(s, ["tracking", track, "aggravated"], String(counts.aggravated));
  return done(s);
}

export function setTrackMax(text: string, track: TrackName, max: number): string {
  const s = load(text);
  writePath(s, ["tracking", track, "max"], String(max));
  return done(s);
}

/**
 * Sets an attribute or skill. When Stamina, Composure or Resolve changes, the
 * matching written max follows the formula only if it equalled the old formula.
 */
export function setTrait(text: string, group: "attributes" | "skills", key: string, value: number): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");
  const s = load(text);
  const k = canonicalKey(key);
  writePath(s, [group, k], String(value));

  if (group === "attributes") {
    const after = { ...before.sheet.attributes, [k]: value };
    const follow = (track: TrackName, formula: (a: Record<string, number>) => number) => {
      const old = formula(before.sheet.attributes);
      const next = formula(after);
      if (old === next) return;
      if (writtenNumber(s.text, ["tracking", track, "max"]) === old) writePath(s, ["tracking", track, "max"], String(next));
    };
    if (k === "stamina") follow("health", healthFormula);
    if (k === "composure" || k === "resolve") follow("willpower", willpowerFormula);
  }
  return done(s);
}

/**
 * Sets a Discipline's dots, in the short form (`auspex: 2`) or the long form (`dots:` under it, added if missing).
 * `key` may be any spelling. Throws when the Discipline isn't in the file, is written in another shape, or the result
 * re-reads as anything but that one change (nothing is saved then).
 */
export function setDisciplineDots(text: string, key: string, dots: number): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");
  const k = canonicalKey(key);
  const doc = parseDocument(load(text).text, { version: "1.2", uniqueKeys: true });
  const section = isMap(doc.contents) ? find(doc.contents, "disciplines")?.value : undefined;
  const pair = isMap(section) ? find(section, k) : undefined;
  if (!pair) throw new Error(`disciplines.${k} isn't in the file`);
  // 1.04: a file only opens when every Discipline is a section with a dots: line, so only that line changes.
  if (!isMap(pair.value)) throw new Error(`disciplines.${k} isn't in the long form`);
  const s = load(text);
  writePath(s, ["disciplines", k, "dots"], String(dots));
  const out = done(s);

  // Guard: the new text must read as the old sheet with only this Discipline's dots changed.
  const after = readSheet(out);
  const expected = { ...before.sheet, disciplines: before.sheet.disciplines.map((d) => (d.key === k ? { ...d, dots } : d)) };
  if (!after.ok || JSON.stringify(after.sheet) !== JSON.stringify(expected)) throw new Error(`disciplines.${k} can't be edited safely`);
  return out;
}

/** Writes the clan name (a label such as "Banu Haqim"), keeping any comment on the line. */
export function setClan(text: string, label: string): string {
  const s = load(text);
  writePath(s, ["clan"], label);
  return done(s);
}

/**
 * Writes top-level `blood_potency:` (added if missing), keeping any comment on the line. Throws when the result
 * doesn't read back as that value (nothing is saved then).
 */
export function setBloodPotency(text: string, value: number): string {
  const s = load(text);
  writePath(s, ["blood_potency"], String(value));
  const out = done(s);
  const after = readSheet(out);
  if (!after.ok || after.sheet.bloodPotency !== value) throw new Error("blood_potency can't be edited safely");
  return out;
}

/**
 * Writes top-level `generation:` (added if missing), keeping any comment on the line; null blanks the number and keeps
 * the line. Throws when the result doesn't read back as that generation.
 */
export function setGeneration(text: string, value: number | null): string {
  const s = load(text);
  if (value !== null) writePath(s, ["generation"], String(value));
  else {
    const pair = find(parseDocument(s.text, { version: "1.2", uniqueKeys: true }).contents as YAMLMap, "generation");
    if (!pair) return text;
    const v = pair.value as Node | null;
    if (v && !isScalar(v)) throw new Error("generation holds a section, not a value");
    const colon = s.text.indexOf(":", (pair.key as Node).range![1]);
    if (v?.range && v.range[1] > v.range[0]) splice(s, colon + 1, v.range[1] - colon - 1, "");
  }
  const out = done(s);
  const after = readSheet(out);
  if (!after.ok || after.sheet.generation !== value) throw new Error("generation can't be edited safely");
  return out;
}

/** Writes a top-level scalar field (`notes` or Story scalar), keeping comments, BOM and EOL. Refuses non-scalar shapes. */
function writeTopScalar(text: string, key: string, value: string, quoted = false): string {
  const s = load(text);
  // A block's last line breaks count: without one at the end of the file, a blank line there would be lost.
  if (value.endsWith("\n") && !s.text.endsWith("\n")) s.text += s.eol;
  const doc = parseDocument(s.text, { version: "1.2", uniqueKeys: true });
  const root = doc.contents as YAMLMap;
  const pair = find(root, key);
  const raw = stringify({ k: value }, { lineWidth: 0 });
  // The library's block for text that starts with a space or tab doesn't read back, so that text is quoted.
  const body = quoted || /^\n*[ \t]/.test(value) ? JSON.stringify(value) : raw.slice(3, -1).replace(/\n/g, s.eol);
  const stripCr = (str: string) => (str.endsWith("\r") ? str.slice(0, -1) : str);
  const withHeaderComment = (b: string, comment: string) => {
    if (!comment) return b;
    const nl = b.indexOf("\n");
    return nl >= 0 ? stripCr(b.slice(0, nl)) + comment + s.eol + b.slice(nl + 1) : b + comment;
  };
  /** A "|+" block (text that ends in blank lines) owns every blank line up to the next section. */
  const keepsBlanks = /^\|\d*\+/.test(body);
  /** Where the new value's text ends; its closing line break follows, unless the text already has it. */
  let end: number;

  if (!pair) {
    let at = sectionSlot(s, root, key);
    // Indented comments under the section before (the template's examples) stay with it.
    at += /^(?:(?:[ \t]*\r?\n)*[ \t]+#[^\n]*\n)*/.exec(s.text.slice(at))![0].length;
    const line = `${key}: ${body}`;
    splice(s, at, 0, line + s.eol);
    end = at + line.length;
  } else {
    const v = pair.value as Node | null;
    if (v && !isScalar(v)) throw new Error(`${key} holds a section, not a value`);
    if (!v || !v.range || (v.value === null && v.range[0] === v.range[1])) {
      const colon = s.text.indexOf(":", (pair.key as Node).range![1]);
      const nl = s.text.indexOf("\n", colon + 1);
      const tailEnd = nl >= 0 ? (nl > colon + 1 && s.text[nl - 1] === "\r" ? nl - 1 : nl) : s.text.length;
      const trailing = s.text.slice(colon + 1, tailEnd);
      const isBlock = /^[|>]/.test(body);
      const nextVal = ` ${isBlock && trailing.trim() ? withHeaderComment(body, trailing) : body}`;
      splice(s, colon + 1, isBlock ? tailEnd - (colon + 1) : 0, nextVal);
      end = colon + 1 + nextVal.length;
    } else {
      const oldSlice = s.text.slice(v.range[0], v.range[1]);
      if (/^[|>]/.test(oldSlice)) {
        const nlIdx = oldSlice.indexOf("\n");
        const firstLine = nlIdx >= 0 ? stripCr(oldSlice.slice(0, nlIdx)) : oldSlice;
        // The sign and the indent digit come in either order: "|-2" or "|2-".
        const headerComment = /^[|>](?:[+-]\d?|\d[+-]?)?(\s.*)$/.exec(firstLine)?.[1] ?? "";
        let nextVal = /^[|>]/.test(body) ? withHeaderComment(body, headerComment) : body + headerComment;
        end = v.range[0] + nextVal.length;
        // The old block's slice includes its closing line break; the new text's own last one is part of the value.
        if (oldSlice.endsWith("\n")) nextVal += s.eol;
        // The old "|+" block's blank lines also set the next section apart: one stays.
        if (/^[|>]\d*\+/.test(oldSlice) && !keepsBlanks && /\n[ \t]*\r?\n$/.test(oldSlice) && v.range[1] < s.text.length) nextVal += s.eol;
        splice(s, v.range[0], v.range[1] - v.range[0], nextVal);
      } else {
        const nl = s.text.indexOf("\n", v.range[1]);
        const tailEnd = nl >= 0 ? (nl > v.range[1] && s.text[nl - 1] === "\r" ? nl - 1 : nl) : s.text.length;
        const trailing = s.text.slice(v.range[1], tailEnd);
        const isBlock = /^[|>]/.test(body);
        const nextVal = isBlock && trailing.trim() ? withHeaderComment(body, trailing) : body;
        splice(s, v.range[0], (isBlock ? tailEnd : v.range[1]) - v.range[0], nextVal);
        end = v.range[0] + nextVal.length;
      }
    }
  }

  // Blank lines after a block would be read as part of it: all of them after "|+", and any with spaces after the others.
  const next = s.text.indexOf("\n", end) + 1;
  const blank = /^[|>]/.test(body) && next > 0 && /^(?:[ \t]*\r?\n)+/.exec(s.text.slice(next));
  if (blank) splice(s, next, blank[0].length, keepsBlanks ? "" : blank[0].replace(/[ \t]+/g, ""));
  return done(s);
}

/** `writeTopScalar`, checked: the file still opens and `key` reads back as exactly `value`. */
function writeText(text: string, key: string, value: string): string {
  // A readable block where that works; on one quoted line where it wouldn't (indented comments right below, say).
  for (const quoted of [false, true]) {
    const out = writeTopScalar(text, key, value, quoted);
    if (!readSheet(out).ok) continue;
    const written = find(parseDocument(load(out).text, { version: "1.2" }).contents as YAMLMap, key)?.value;
    if (isScalar(written) && written.value === value) return out;
  }
  throw new Error(`${key} can't be edited safely`);
}

/** Writes top-level `notes:` (added if missing), keeping comments, BOM and EOL. Refuses non-scalar notes. */
export function setNotes(text: string, value: string): string {
  return writeText(text, "notes", value);
}

/** Writes a top-level Story scalar (`concept`, `sire`, `ambition`, `desire`, `predator_type`). */
export function setStoryText(text: string, field: StoryScalarField, value: string): string {
  return writeText(text, field, value);
}

/** Removes a top-level Story scalar key (used by undo when the key was originally absent). */
export function removeStoryKey(text: string, field: StoryScalarField): string {
  const s = load(text);
  const doc = parseDocument(s.text, { version: "1.2", uniqueKeys: true });
  const root = doc.contents as YAMLMap;
  const pair = find(root, field);
  if (!pair) return text;
  const v = pair.value as Node | null;
  if (v && !isScalar(v)) throw new Error(`${field} holds a section, not a value`);
  const keyStart = (pair.key as Node).range![0];
  const lineStart = s.text.lastIndexOf("\n", keyStart - 1) + 1;
  const end = afterPair(s, pair);
  splice(s, lineStart, end - lineStart, "");
  return done(s);
}

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return "kk-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Keeps a valid tracking.id, otherwise writes one. */
export function ensureId(text: string, make: () => string = newId): { text: string; id: string } {
  const r = readSheet(text);
  if (!r.ok) throw new Error("This file doesn't open, so it can't be edited");
  if (r.sheet.tracking.id !== null && isValidId(r.sheet.tracking.id)) return { text, id: r.sheet.tracking.id };
  const id = make();
  return { text: writeId(text, id), id };
}

/** Writes `id` as tracking.id, replacing whatever is there. */
export function writeId(text: string, id: string): string {
  const s = load(text);
  const written = parseDocument(s.text, { version: "1.2" });
  const tracking = find(written.contents as YAMLMap, "tracking")?.value;
  const idPair = isMap(tracking) ? find(tracking, "id") : undefined;
  if (idPair && idPair.value && !isScalar(idPair.value)) {
    // A non-text id (a list or map): replace the whole value.
    replaceValue(s, idPair, ` ${id}`);
  } else {
    writePath(s, ["tracking", "id"], id);
  }
  return done(s);
}
