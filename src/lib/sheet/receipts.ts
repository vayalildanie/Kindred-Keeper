/**
 * The `receipts:` section (format 1.05): the character's history, written and owned by the app. Newest last, at
 * most RECEIPT_LIMIT. The app rewrites the whole section when it changes; everything else in the file stays byte for
 * byte. A receipt that can't be read is dropped with a `bad-receipt` warning, and the file still opens.
 */
import { isMap, isSeq, isScalar, parseDocument } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import type { Entry, EntryField } from "./disciplines-section";
import type { Warn } from "./yaml-nodes";
import { findPair, plain } from "./yaml-nodes";

/** A number or text, or (1.05 part B) a whole power or rite list. */
export type ChangeValue = number | string | Entry[];
/**
 * Path → [before, after]. Paths: "hunger", "humanity.rating", "humanity.stains", "experience.earned",
 * "experience.spent", "health.superficial|aggravated|max", "willpower.superficial|aggravated|max",
 * "attributes.<key>", "skills.<key>", "disciplines.<key>.dots", "blood_potency", "clan", and (1.05 part B)
 * "disciplines.<key>.powers|rituals|ceremonies|formulae", whose values are whole lists. "story.<field>" and "story.<section>"
 * (`story-changes.ts`; since 1.13 also "story.specialties" and "story.convictions") hold the text itself.
 */
export type Changes = Record<string, [ChangeValue, ChangeValue]>;

export interface SavedRoll {
  dice: { value: number; hunger: boolean; surge?: true }[];
  difficulty: number;
  rerolled: boolean;
}

export interface SavedReceipt {
  no: number;
  /** Local time, "YYYY-MM-DDTHH:MM". */
  time: string;
  /** A Command kind ("roll", "rouse", "xp" …) or "tap" | "edit" | "spend". */
  kind: string;
  input: string;
  result: string;
  changes?: Changes;
  roll?: SavedRoll;
  parts?: string[];
  rouse?: { dice: number[]; hungerBefore: number; hungerAfter: number };
  surge?: number;
  rerollOf?: number;
  open?: true;
}

export const RECEIPT_LIMIT = 30;

const BOM = "﻿";
const q = (s: string) => JSON.stringify(s);
const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
const isStr = (s: unknown): s is string => typeof s === "string";
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

// --- reading -------------------------------------------------------------------------------------------------

/** "7" normal, "h6" Hunger, "s9" Blood Surge, "hs9" both. */
function readDie(v: unknown): SavedRoll["dice"][number] | null {
  if (isInt(v)) return v >= 1 && v <= 10 ? { value: v, hunger: false } : null;
  if (!isStr(v)) return null;
  const m = /^(h?)(s?)(\d+)$/.exec(v);
  if (!m) return null;
  const value = Number(m[3]);
  if (value < 1 || value > 10) return null;
  return m[2] ? { value, hunger: m[1] === "h", surge: true } : { value, hunger: m[1] === "h" };
}

const isField = (x: unknown): x is EntryField => x === null || typeof x === "boolean" || typeof x === "number" || isStr(x);
const isEntry = (x: unknown): x is Entry => isRecord(x) && isStr(x.name) && Object.values(x).every(isField);
const isValue = (x: unknown): x is ChangeValue => isInt(x) || isStr(x) || (Array.isArray(x) && x.every(isEntry));

function readChanges(v: unknown): Changes | null {
  if (!isRecord(v)) return null;
  const out: Changes = {};
  for (const [k, pair] of Object.entries(v)) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(isValue)) return null;
    out[k] = [pair[0], pair[1]];
  }
  return out;
}

function readRoll(v: unknown): SavedRoll | null {
  if (!isRecord(v) || !isInt(v.difficulty) || typeof v.rerolled !== "boolean" || !Array.isArray(v.dice)) return null;
  const dice = v.dice.map(readDie);
  if (dice.some((d) => d === null)) return null;
  return { dice: dice as SavedRoll["dice"], difficulty: v.difficulty, rerolled: v.rerolled };
}

function readRouse(v: unknown): SavedReceipt["rouse"] | null {
  if (!isRecord(v) || !Array.isArray(v.dice) || !v.dice.every(isInt) || !isInt(v.hunger_before) || !isInt(v.hunger_after)) return null;
  return { dice: v.dice, hungerBefore: v.hunger_before, hungerAfter: v.hunger_after };
}

/** One receipt from its plain value, or null when it can't be read. */
function readOne(v: unknown): SavedReceipt | null {
  if (!isRecord(v)) return null;
  const { no, time, kind, input, result } = v;
  if (!isInt(no) || no < 1 || !isStr(time) || !isStr(kind) || !isStr(input) || !isStr(result)) return null;
  const r: SavedReceipt = { no, time, kind, input, result };
  if ("changes" in v) {
    const c = readChanges(v.changes);
    if (c === null) return null;
    r.changes = c;
  }
  if ("roll" in v) {
    const roll = readRoll(v.roll);
    if (roll === null) return null;
    r.roll = roll;
  }
  if ("parts" in v) {
    if (!Array.isArray(v.parts) || !v.parts.every(isStr)) return null;
    r.parts = v.parts;
  }
  if ("rouse" in v) {
    const rouse = readRouse(v.rouse);
    if (rouse === null) return null;
    r.rouse = rouse;
  }
  if ("surge" in v) {
    if (!isInt(v.surge) || v.surge < 0) return null;
    r.surge = v.surge;
  }
  if ("reroll_of" in v) {
    if (!isInt(v.reroll_of)) return null;
    r.rerollOf = v.reroll_of;
  }
  if ("open" in v) {
    if (v.open !== true) return null;
    r.open = true;
  }
  return r;
}

/** The receipts in a `receipts:` value node (newest last); a broken one is dropped with a warning. */
export function readReceipts(node: unknown, warn: Warn): SavedReceipt[] {
  if (node === undefined || node === null || (isScalar(node) && node.value === null)) return [];
  if (!isSeq(node)) {
    warn("bad-receipt", ["receipts"], node, "receipts should be a list written by the app; ignored");
    return [];
  }
  const out: SavedReceipt[] = [];
  node.items.forEach((item, i) => {
    const r = readOne(plain(item));
    if (r) out.push(r);
    else warn("bad-receipt", ["receipts", i], item, "A receipt the app can't read was left out (it can't be undone)");
  });
  return out.slice(-RECEIPT_LIMIT);
}

// --- writing -------------------------------------------------------------------------------------------------

const dieText = (d: SavedRoll["dice"][number]) => (d.hunger || d.surge ? q(`${d.hunger ? "h" : ""}${d.surge ? "s" : ""}${d.value}`) : String(d.value));
const field = (v: EntryField) => (isStr(v) ? q(v) : String(v));
const fieldKey = (k: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : q(k));
const entryText = (e: Entry) => `{ ${Object.entries(e).map(([k, v]) => `${fieldKey(k)}: ${field(v)}`).join(", ")} }`;
const listText = (l: Entry[]) => `[${l.map(entryText).join(", ")}]`;
const scalar = (v: ChangeValue) => (Array.isArray(v) ? listText(v) : typeof v === "number" ? String(v) : q(v));

function receiptLines(r: SavedReceipt): string[] {
  const lines = [`  - no: ${r.no}`, `    time: ${q(r.time)}`, `    kind: ${q(r.kind)}`, `    input: ${q(r.input)}`, `    result: ${q(r.result)}`];
  if (r.changes && Object.values(r.changes).some(([a, b]) => Array.isArray(a) || Array.isArray(b))) {
    // A list change (1.05 part B) goes on lines of its own: before, then after.
    lines.push("    changes:");
    for (const [k, [a, b]] of Object.entries(r.changes)) {
      if (Array.isArray(a) || Array.isArray(b)) lines.push(`      ${q(k)}:`, `        - ${scalar(a)}`, `        - ${scalar(b)}`);
      else lines.push(`      ${q(k)}: [${scalar(a)}, ${scalar(b)}]`);
    }
  } else if (r.changes) {
    const items = Object.entries(r.changes).map(([k, [a, b]]) => `${q(k)}: [${scalar(a)}, ${scalar(b)}]`);
    lines.push(`    changes: { ${items.join(", ")} }`);
  }
  if (r.roll) lines.push(`    roll: { difficulty: ${r.roll.difficulty}, rerolled: ${r.roll.rerolled}, dice: [${r.roll.dice.map(dieText).join(", ")}] }`);
  if (r.parts) lines.push(`    parts: [${r.parts.map(q).join(", ")}]`);
  if (r.rouse) lines.push(`    rouse: { dice: [${r.rouse.dice.join(", ")}], hunger_before: ${r.rouse.hungerBefore}, hunger_after: ${r.rouse.hungerAfter} }`);
  if (r.surge !== undefined) lines.push(`    surge: ${r.surge}`);
  if (r.rerollOf !== undefined) lines.push(`    reroll_of: ${r.rerollOf}`);
  if (r.open) lines.push("    open: true");
  return lines;
}

/** The section's text, each line ended by `eol`. */
function sectionText(receipts: readonly SavedReceipt[], eol: string): string {
  const lines = ["receipts:  # written by KindredKeeper; newest last, 30 at most", ...receipts.flatMap(receiptLines)];
  return lines.map((l) => l + eol).join("");
}

/** Start of the line holding `offset`. */
const lineStart = (text: string, offset: number) => text.lastIndexOf("\n", offset - 1) + 1;

/** Offset just after the line on which `offset - 1` sits (the end of text if there is no newline). */
function lineEnd(text: string, offset: number): number {
  if (offset > 0 && text[offset - 1] === "\n") return offset;
  const nl = text.indexOf("\n", offset);
  return nl < 0 ? text.length : nl + 1;
}

/** Where the `receipts:` pair sits: [start of its line, just after its value's last line]. */
function pairSpan(body: string, pair: Pair): [number, number] {
  const key = pair.key as Node;
  const value = pair.value as Node | null;
  const end = value?.range ? value.range[1] : key.range![1];
  return [lineStart(body, key.range![0]), lineEnd(body, end)];
}

/** Replaces the `receipts:` section with `receipts` (the newest RECEIPT_LIMIT); an empty list removes it. */
export function writeReceipts(text: string, receipts: readonly SavedReceipt[]): string {
  const bom = text.startsWith(BOM);
  const body = bom ? text.slice(1) : text;
  const eol = body.includes("\r\n") ? "\r\n" : "\n";
  const kept = receipts.slice(-RECEIPT_LIMIT);
  const section = kept.length > 0 ? sectionText(kept, eol) : "";
  const root = parseDocument(body).contents;
  const pair = isMap(root) ? findPair(root as YAMLMap, "receipts") : undefined;
  let out: string;
  if (pair) {
    const span = pairSpan(body, pair);
    const end = span[1];
    let start = span[0];
    // Removing the section also takes the blank line the app put before it.
    if (!section && body.slice(0, start).endsWith(eol + eol)) start -= eol.length;
    out = body.slice(0, start) + section + body.slice(end);
  } else if (!section) {
    out = body;
  } else {
    const ended = body === "" || body.endsWith("\n") ? body : body + eol;
    out = ended + eol + section;
  }
  return (bom ? BOM : "") + out;
}

/** The receipts as the file holds them, or [] when it has none or doesn't parse. */
function listOf(text: string): SavedReceipt[] {
  const body = text.startsWith(BOM) ? text.slice(1) : text;
  const root = parseDocument(body).contents;
  const node = isMap(root) ? findPair(root as YAMLMap, "receipts")?.value : undefined;
  return readReceipts(node, () => {});
}

/** Any receipt still open is written as closed (an export, an import). The text is unchanged when none is open. */
export function closeOpenReceipts(text: string): string {
  const list = listOf(text);
  if (!list.some((r) => r.open)) return text;
  return writeReceipts(
    text,
    list.map((r) => {
      if (!r.open) return r;
      const copy = { ...r };
      delete copy.open;
      return copy;
    }),
  );
}

/** The text without its `receipts:` section (export with Include Receipts off). */
export function withoutReceipts(text: string): string {
  return writeReceipts(text, []);
}
