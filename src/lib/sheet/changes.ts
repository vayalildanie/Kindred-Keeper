/**
 * What a receipt changed (path → [before, after]), in words, and how to take it back. Only values the app edits are
 * tracked: Hunger, Humanity and stains, Health and Willpower, experience, attributes, skills, Discipline dots,
 * generation, Blood Potency and the clan; (1.05 part B) each Discipline's power and rite lists, as whole lists; and Story's fields and
 * sections (`story-changes.ts`), with the specialties since 1.13.
 */
import { setBloodPotency, setClan, setDisciplineDots, setGeneration, setTrack, setTrackMax, setTrait, setTracked, type TrackedField } from "./edit";
import { LIST_NAMES, readLists, rebuildDisciplines, type DisciplineEdit, type Entry, type ListName } from "./disciplines-section";
import { applyStoryChange, describeStoryChange, isSectionPath, isStoryPath, joinSectionChanges, storyChangeLabel, storyPreflight } from "./story-changes";
import { keyWords } from "./names";
import { readSheet } from "./read";
import { writeReceipts, type ChangeValue, type Changes, type SavedReceipt } from "./receipts";
import type { Sheet } from "./types";

const TRACKED: readonly TrackedField[] = ["hunger", "humanity.rating", "humanity.stains", "experience.earned", "experience.spent"];
const TRACKS = ["health", "willpower"] as const;
/** A receipt holds numbers and text, so a blank generation is written in words. */
const NOT_SET = "not set";
const PARTS = ["superficial", "aggravated", "max"] as const;

/** Every tracked value of a sheet, by path. */
function valuesOf(s: Sheet): Record<string, ChangeValue> {
  const v: Record<string, ChangeValue> = {
    hunger: s.tracking.hunger,
    "humanity.rating": s.tracking.humanity.rating,
    "humanity.stains": s.tracking.humanity.stains,
    "experience.earned": s.tracking.experience.earned,
    "experience.spent": s.tracking.experience.spent,
    generation: s.generation ?? NOT_SET,
    blood_potency: s.bloodPotency,
    clan: s.clan.label,
  };
  for (const t of TRACKS) for (const p of PARTS) v[`${t}.${p}`] = s.tracking[t][p];
  for (const [k, n] of Object.entries(s.attributes)) v[`attributes.${k}`] = n;
  for (const [k, n] of Object.entries(s.skills)) v[`skills.${k}`] = n;
  for (const d of s.disciplines) v[`disciplines.${d.key}.dots`] = d.dots;
  return v;
}

export function diffSheets(before: Sheet, after: Sheet): Changes {
  const a = valuesOf(before);
  const b = valuesOf(after);
  const out: Changes = {};
  for (const k of Object.keys(b)) if (k in a && a[k] !== b[k]) out[k] = [a[k], b[k]];
  return out;
}

/** An entry as text with its fields in a fixed order, so field order never counts as a change. */
const entryKey = (e: Entry) => JSON.stringify(Object.keys(e).sort().map((k) => [k, e[k]]));

/**
 * Equal values. Lists hold the same entries, in any order: the rebuilt section orders entries by level, which is
 * tidying, not a change.
 */
export function sameValue(a: ChangeValue, b: ChangeValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    const ka = a.map(entryKey).sort();
    const kb = b.map(entryKey).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i]);
  }
  return a === b;
}

/** List paths ("disciplines.<key>.<list>") whose lists differ between two texts, as whole lists. */
/** `readLists`, or nothing when the section is in a shape the rebuild can't handle (flow style): list tracking is then skipped, and only a pick refuses. */
function listsOf(text: string): Record<string, Entry[]> {
  try {
    return readLists(text);
  } catch {
    return {};
  }
}

export function diffLists(beforeText: string, afterText: string): Changes {
  const a = listsOf(beforeText);
  const b = listsOf(afterText);
  const out: Changes = {};
  for (const k of Object.keys(b)) {
    const before = a[k] ?? [];
    if (!sameValue(before, b[k])) out[`disciplines.${k}`] = [before, b[k]];
  }
  return out;
}

const isDamagePath = (path: string) => TRACKS.some((t) => path === `${t}.superficial` || path === `${t}.aggravated`);

const isListPath = (path: string) => {
  const [head, , tail] = path.split(".");
  return head === "disciplines" && (LIST_NAMES as readonly string[]).includes(tail);
};

/** Older's before, newer's after; a value back where it began drops out. */
export function mergeChanges(older: Changes, newer: Changes): Changes {
  const out: Changes = { ...older };
  for (const [k, [b, a]] of Object.entries(newer)) {
    const [start, end] = !(k in older) ? [b, a] : isSectionPath(k) ? joinSectionChanges(older[k], [b, a]) : [older[k][0], a];
    if (sameValue(start, end)) delete out[k];
    else out[k] = [start, end];
  }
  return out;
}

const LABELS: Record<string, string> = {
  hunger: "Hunger",
  "humanity.rating": "Humanity",
  "humanity.stains": "Stains",
  "experience.earned": "Experience",
  "experience.spent": "Spent",
  generation: "Generation",
  blood_potency: "Blood Potency",
  clan: "Clan",
};

/** "Stealth", "Health superficial", "Dominate", "Clan". */
export function changeLabel(path: string): string {
  if (isStoryPath(path)) return storyChangeLabel(path);
  if (path in LABELS) return LABELS[path];
  const [head, key, tail] = path.split(".");
  if (head === "health" || head === "willpower") return `${keyWords(head)} ${key}`;
  if (head === "disciplines" && tail === "dots") return keyWords(key);
  if (head === "disciplines" && isListPath(path)) return `${keyWords(key)} ${tail}`;
  return keyWords(key ?? head);
}

/** "+ Mesmerize − Compel": names added, then names removed. */
function listWords(before: Entry[], after: Entry[]): string {
  const had = new Set(before.map((e) => e.name));
  const has = new Set(after.map((e) => e.name));
  const parts = [...after.filter((e) => !had.has(e.name)).map((e) => `+ ${e.name}`), ...before.filter((e) => !has.has(e.name)).map((e) => `− ${e.name}`)];
  return parts.length ? parts.join(" ") : "tidied";
}

/** `isNamed`: names the caller already shows, left out of the additions (a spending session's purchases). */
export function describeChanges(changes: Changes, isNamed?: (name: string) => boolean): string {
  return Object.entries(changes)
    .map(([k, [b, a]]) =>
      isStoryPath(k)
        ? describeStoryChange(k, b, a, isNamed)
        : Array.isArray(b) || Array.isArray(a)
          ? `${changeLabel(k)}: ${listWords(Array.isArray(b) ? b : [], Array.isArray(a) ? a : [])}`
          : `${changeLabel(k)} ${b} → ${a}`,
    )
    .filter(Boolean)
    .join(", ");
}

/** Sets one path to `value` in `text`. A track's damage is two numbers, set together by `applyReceiptChanges`. */
function setPath(text: string, path: string, value: ChangeValue): string {
  if ((TRACKED as readonly string[]).includes(path)) return setTracked(text, path as TrackedField, Number(value));
  if (path === "clan") return setClan(text, String(value));
  if (path === "generation") return setGeneration(text, value === NOT_SET ? null : Number(value));
  if (path === "blood_potency") return setBloodPotency(text, Number(value));
  const [head, key, tail] = path.split(".");
  if ((head === "health" || head === "willpower") && key === "max") return setTrackMax(text, head, Number(value));
  if (head === "attributes" || head === "skills") return setTrait(text, head, key, Number(value));
  if (head === "disciplines" && tail === "dots") return setDisciplineDots(text, key, Number(value));
  throw new Error(`Unknown change ${path}`);
}

/**
 * Checks that every path in `receipt.changes` still matches `before` (for `redo`) or `after` (for `undo`), then sets
 * every scalar and rebuilds `disciplines:` once for any list paths. Otherwise nothing changes and the message names
 * the first value that moved.
 */
function applyReceiptChanges(
  text: string,
  sheet: Sheet,
  receipt: SavedReceipt,
  dir: "undo" | "redo",
): { ok: true; text: string } | { ok: false; message: string } {
  const now = valuesOf(sheet);
  const lists = listsOf(text);
  const changes = Object.entries(receipt.changes ?? {});
  for (const [path, [before, after]] of changes) {
    const expected = dir === "undo" ? after : before;
    if (isStoryPath(path)) {
      const msg = storyPreflight(text, path, expected, dir);
      if (msg) return { ok: false, message: msg };
    } else if (isListPath(path)) {
      if (!sameValue(lists[path.slice("disciplines.".length)] ?? [], expected)) {
        return { ok: false, message: `${changeLabel(path)} changed since, so \`${dir}\` stops here` };
      }
    } else if (now[path] !== expected) {
      const shown = path in now ? now[path] : "gone";
      return { ok: false, message: `${changeLabel(path)} is ${shown} now, not ${expected}, so \`${dir}\` stops here` };
    }
  }
  let out = text;
  try {
    for (const [path, [before, after]] of changes) {
      if (isStoryPath(path)) out = dir === "undo" ? applyStoryChange(out, path, before, after) : applyStoryChange(out, path, after, before);
      else if (!isListPath(path) && !isDamagePath(path)) out = setPath(out, path, dir === "undo" ? before : after);
    }
    // Both damage numbers of a track in one step: set one at a time, there can be more damage than boxes halfway.
    for (const track of TRACKS) {
      const target = (part: "superficial" | "aggravated") => {
        const change = receipt.changes?.[`${track}.${part}`];
        return change ? Number(change[dir === "undo" ? 0 : 1]) : sheet.tracking[track][part];
      };
      if (changes.some(([path]) => isDamagePath(path) && path.startsWith(track))) {
        out = setTrack(out, track, { superficial: target("superficial"), aggravated: target("aggravated") });
      }
    }
    // Every list changes in one rebuild of the disciplines section.
    const edits: Record<string, DisciplineEdit> = {};
    for (const [path, [before, after]] of changes) {
      if (!isListPath(path)) continue;
      const target = dir === "undo" ? before : after;
      const [, key, list] = path.split(".");
      edits[key] = { lists: { ...edits[key]?.lists, [list as ListName]: Array.isArray(target) ? target : [] } };
    }
    if (Object.keys(edits).length) out = rebuildDisciplines(out, edits);
  } catch {
    return {
      ok: false,
      message:
        dir === "undo"
          ? "That change can't be taken back in this file, so `undo` stops here"
          : "That change can't be reapplied in this file, so `redo` stops here",
    };
  }
  return { ok: true, text: out };
}

/**
 * Takes back the newest receipt: every changed value must still read its `after`; each is set back to `before` and
 * the receipt is removed, in one text. Otherwise nothing changes and the message names the first value that moved.
 */
export function undoLast(text: string): { ok: true; text: string; undone: SavedReceipt } | { ok: false; message: string } {
  const r = readSheet(text);
  if (!r.ok) return { ok: false, message: r.error.message };
  const list = r.sheet.receipts;
  const last = list[list.length - 1];
  if (!last) return { ok: false, message: "Nothing to undo" };
  const applied = applyReceiptChanges(text, r.sheet, last, "undo");
  if (!applied.ok) return applied;
  return { ok: true, text: writeReceipts(applied.text, list.slice(0, -1)), undone: last };
}

/**
 * Reapplies an undone receipt verbatim: every changed value must still read its `before`; each is set to `after` and
 * the original receipt (with its exact dice, timestamp and number) is appended, in one text.
 */
export function redoReceipt(
  text: string,
  receipt: SavedReceipt,
): { ok: true; text: string; redone: SavedReceipt } | { ok: false; message: string } {
  const r = readSheet(text);
  if (!r.ok) return { ok: false, message: r.error.message };
  const applied = applyReceiptChanges(text, r.sheet, receipt, "redo");
  if (!applied.ok) return applied;
  return { ok: true, text: writeReceipts(applied.text, [...r.sheet.receipts, receipt]), redone: receipt };
}
