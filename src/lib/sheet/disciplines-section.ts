/**
 * 1.05 part B: the `disciplines:` section rebuilt whole, in one fixed layout, whenever a power or rite is added or
 * removed (approach B in the 1.05 spec). Everything outside the section stays byte for byte; inside it, same-line
 * comments survive and other comments may go.
 *
 * Layout: the 12 Disciplines in template order, then any others as they were; per Discipline `dots:` first, then its
 * other keys as written, then `powers:` (when it has any), then `rituals:` / `ceremonies:` / `formulae:` (always for
 * the Discipline that owns the list, `[]` when empty; for others only when non-empty). Entries are block maps with
 * `name:` and `level:` first, ordered by level (no level last), each keeping every field it had.
 */
import { isMap, isScalar, isSeq, parseDocument, stringify } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { DISCIPLINES, canonicalKey } from "./names";
import { readSheet } from "./read";

const BOM = "﻿";

export type EntryField = string | number | boolean | null;
export type Entry = { name: string } & Record<string, EntryField>;
export type ListName = "powers" | "rituals" | "ceremonies" | "formulae";
export const LIST_NAMES: readonly ListName[] = ["powers", "rituals", "ceremonies", "formulae"];

/** The Discipline that owns each rite list: it always writes it, `[]` when empty. */
const OWNER: Record<string, ListName> = { blood_sorcery: "rituals", oblivion: "ceremonies", thin_blood_alchemy: "formulae" };

export interface DisciplineEdit {
  dots?: number;
  lists?: Partial<Record<ListName, Entry[]>>;
}

interface Parsed {
  body: string;
  bom: boolean;
  eol: string;
  pair: Pair;
  map: YAMLMap;
}

const keyOf = (p: Pair) => (isScalar(p.key) ? String(p.key.value) : "");

function parse(text: string): Parsed {
  if (!readSheet(text).ok) throw new Error("This file doesn't open, so it can't be edited");
  const bom = text.startsWith(BOM);
  const body = bom ? text.slice(1) : text;
  const doc = parseDocument(body, { version: "1.2", uniqueKeys: true });
  const root = doc.contents;
  const pair = isMap(root) ? root.items.find((p) => canonicalKey(keyOf(p)) === "disciplines") : undefined;
  if (!pair || !isMap(pair.value) || pair.value.flow) throw new Error("The disciplines section isn't in a shape the app can rewrite");
  return { body, bom, eol: body.includes("\r\n") ? "\r\n" : "\n", pair, map: pair.value };
}

/** The line holding `offset`, without its line break. */
function lineAt(body: string, offset: number): string {
  const start = body.lastIndexOf("\n", offset - 1) + 1;
  const end = body.indexOf("\n", offset);
  return body.slice(start, end < 0 ? body.length : end).replace(/\r$/, "");
}

/** A same-line comment (with the spaces before it), or "". Skips # inside quotes. */
function commentOf(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      if (i === 0 || /[\s:[{,-]/.test(line[i - 1])) quote = c;
    } else if (c === "#" && i > 0 && /\s/.test(line[i - 1])) {
      let j = i;
      while (j > 0 && /\s/.test(line[j - 1])) j--;
      return line.slice(j);
    }
  }
  return "";
}

const nodeStart = (n: unknown) => ((n as Node | null)?.range ? (n as Node).range![0] : -1);

function entryOf(item: unknown): Entry | null {
  if (isScalar(item)) return item.value === null || item.value === "" ? null : { name: String(item.value) };
  if (!isMap(item)) return null;
  const out: Record<string, EntryField> = {};
  for (const p of item.items) {
    const v = isScalar(p.value) ? (p.value.value as EntryField) : p.value === null ? null : (JSON.stringify((p.value as Node).toJSON()) as EntryField);
    out[keyOf(p)] = v ?? null;
  }
  return { ...out, name: String(out.name ?? "") } as Entry;
}

/** Every Discipline's four lists, keyed "<discipline>.<list>", each entry with every field (`- Awe` reads as a name). */
export function readLists(text: string): Record<string, Entry[]> {
  const { map } = parse(text);
  const out: Record<string, Entry[]> = {};
  for (const d of map.items) {
    const key = canonicalKey(keyOf(d));
    const lists = isMap(d.value) ? d.value : null;
    for (const list of LIST_NAMES) {
      const seq = lists?.items.find((p) => canonicalKey(keyOf(p)) === list)?.value;
      out[`${key}.${list}`] = isSeq(seq) ? seq.items.map(entryOf).filter((e): e is Entry => e !== null) : [];
    }
  }
  return out;
}

/** A scalar for `k: v`, quoted only when YAML needs it. */
function scalarText(v: EntryField): string {
  if (v === null) return "";
  if (typeof v === "string" && /[\r\n]/.test(v)) return JSON.stringify(v);
  return stringify(v).trimEnd();
}

const sortByLevel = (list: Entry[]) =>
  list
    .map((e, i) => ({ e, i, l: typeof e.level === "number" ? e.level : Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.l - b.l || a.i - b.i)
    .map((x) => x.e);

/** Name and level first, then the other fields in their order; a bare name gets its level from `levelOf`. */
function tidy(e: Entry, levelOf?: (name: string) => number | null): Entry {
  const { name, level, ...rest } = e;
  const known = level === undefined ? (levelOf?.(name) ?? undefined) : level;
  return { name, ...(known !== undefined ? { level: known } : {}), ...rest } as Entry;
}

/**
 * Rewrites the whole disciplines section with `edits` applied (dots, and whole lists replaced), in the fixed layout.
 * Throws when the file doesn't open, a Discipline isn't in it, or the result doesn't read back as exactly that.
 */
export function rebuildDisciplines(text: string, edits: Record<string, DisciplineEdit>, levelOf?: (name: string) => number | null): string {
  const before = readSheet(text);
  if (!before.ok) throw new Error("This file doesn't open, so it can't be edited");
  const { body, bom, eol, pair, map } = parse(text);
  const lists = readLists(text);
  const present = new Map(map.items.map((p) => [canonicalKey(keyOf(p)), p]));
  for (const k of Object.keys(edits)) if (!present.has(canonicalKey(k))) throw new Error(`disciplines.${k} isn't in the file`);
  const edit = (k: string) => edits[k] ?? edits[Object.keys(edits).find((e) => canonicalKey(e) === k) ?? ""] ?? {};

  // Same-line comments on entries, by discipline, list and name.
  const entryComments = new Map<string, string>();
  const order = [...DISCIPLINES, ...map.items.map((p) => canonicalKey(keyOf(p))).filter((k) => !DISCIPLINES.includes(k))];
  const lines: string[] = [];
  const expected: Record<string, { dots: number; lists: Record<string, Entry[]> }> = {};

  for (const k of order) {
    const p = present.get(k);
    if (!p || !isMap(p.value)) throw new Error(`disciplines.${k} isn't in the long form`);
    const dmap = p.value;
    const keyText = DISCIPLINES.includes(k) ? k : keyOf(p);
    lines.push(`  ${keyText}:${commentOf(lineAt(body, nodeStart(p.key)))}`);
    const e = edit(k);
    const dotsPair = dmap.items.find((x) => canonicalKey(keyOf(x)) === "dots");
    const dots = e.dots ?? Number(isScalar(dotsPair?.value) ? dotsPair.value.value : 0);
    lines.push(`    dots: ${dots}${dotsPair ? commentOf(lineAt(body, nodeStart(dotsPair.value ?? dotsPair.key))) : ""}`);
    for (const x of dmap.items) {
      const name = canonicalKey(keyOf(x));
      if (name === "dots" || (LIST_NAMES as readonly string[]).includes(name)) continue;
      // Other keys (method:, notes a person added) are copied as written, comments included.
      const start = body.lastIndexOf("\n", nodeStart(x.key) - 1) + 1;
      const v = x.value as Node | null;
      let end = v?.range ? v.range[1] : (x.key as Node).range![1];
      if (body[end - 1] !== "\n") {
        const nl = body.indexOf("\n", end);
        end = nl < 0 ? body.length : nl + 1;
      }
      // Every line of the value is kept (blank lines and #-led lines inside a block are its text), moved to the
      // section's indent; only blank or comment lines trailing after the value are left out.
      const copied = body.slice(start, end).split(/\r?\n/);
      while (copied.length > 1 && /^\s*(#.*)?$/.test(copied[copied.length - 1])) copied.pop();
      const shift = 4 - (copied[0].length - copied[0].trimStart().length);
      const move = (l: string) => (l.trim() === "" ? "" : shift >= 0 ? " ".repeat(shift) + l : l.replace(new RegExp(`^ {0,${-shift}}`), ""));
      lines.push(...copied.map(move));
    }
    expected[k] = { dots, lists: {} };
    for (const list of LIST_NAMES) {
      const seq = dmap.items.find((x) => canonicalKey(keyOf(x)) === list)?.value;
      if (isSeq(seq)) {
        for (const item of seq.items) {
          // A field holding a list or a block would come back as a quoted string: refuse instead.
          const nested = isMap(item) ? item.items.find((f) => f.value !== null && !isScalar(f.value)) : undefined;
          if (nested) throw new Error(`disciplines.${k}.${list}: ${keyOf(nested)} holds a list or block, so this section can't be rewritten`);
          const en = entryOf(item);
          const at = isMap(item) ? nodeStart(item.items[0]?.key) : nodeStart(item);
          if (en && at >= 0) entryComments.set(`${k}.${list}.${en.name}`, commentOf(lineAt(body, at)));
        }
      }
      const entries = sortByLevel((e.lists?.[list] ?? lists[`${k}.${list}`] ?? []).map((x) => tidy(x, levelOf)));
      expected[k].lists[list] = entries;
      if (entries.length === 0) {
        if (OWNER[k] === list) lines.push(`    ${list}: []`);
        continue;
      }
      lines.push(`    ${list}:`);
      for (const en of entries) {
        const [first, ...rest] = Object.entries(en);
        lines.push(`      - ${first[0]}: ${scalarText(first[1])}`.trimEnd() + (entryComments.get(`${k}.${list}.${en.name}`) ?? ""));
        for (const [f, v] of rest) lines.push(`        ${f}: ${scalarText(v)}`.trimEnd());
      }
    }
  }

  const start = nodeStart(pair.key);
  let end = map.range![1];
  if (body[end - 1] !== "\n") {
    const nl = body.indexOf("\n", end);
    end = nl < 0 ? body.length : nl + 1;
  }
  const head = `${keyOf(pair)}:${commentOf(lineAt(body, start))}`;
  const section = [head, ...lines].join(eol) + eol;
  const out = (bom ? BOM : "") + body.slice(0, start) + section + body.slice(end);

  // Guard: the result opens, and reads as the old sheet with only these dots and lists changed.
  const after = readSheet(out);
  if (!after.ok) throw new Error("That change would leave a file that doesn't open");
  const readBack = readLists(out);
  for (const [k, x] of Object.entries(expected)) {
    const d = after.sheet.disciplines.find((y) => y.key === k);
    if (!d || d.dots !== x.dots) throw new Error(`disciplines.${k} can't be edited safely`);
    for (const list of LIST_NAMES) {
      if (JSON.stringify(readBack[`${k}.${list}`]) !== JSON.stringify(x.lists[list])) throw new Error(`disciplines.${k}.${list} can't be edited safely`);
    }
  }
  // Every other key under each Discipline (method:, notes) must read back the same.
  const skip = new Set<string>(["dots", ...LIST_NAMES]);
  const extras = (t: string) =>
    JSON.stringify(
      parse(t)
        .map.items.map((d) => [
          canonicalKey(keyOf(d)),
          isMap(d.value) ? d.value.items.filter((x) => !skip.has(canonicalKey(keyOf(x)))).map((x) => [keyOf(x), (x.value as Node | null)?.toJSON() ?? null]) : [],
        ])
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    );
  if (extras(out) !== extras(text)) throw new Error("disciplines can't be edited safely");
  const rest = (s: typeof after.sheet) => JSON.stringify({ ...s, disciplines: null, receipts: null });
  if (rest(after.sheet) !== rest(before.sheet)) throw new Error("disciplines can't be edited safely");
  return out;
}
