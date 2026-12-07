/**
 * What a receipt changed (path → [before, after]), in words, and how to take it back. Only values the app edits are
 * tracked: Hunger, Humanity and stains, Health and Willpower, experience, attributes, skills, Discipline dots, Blood
 * Potency and the clan.
 */
import { setBloodPotency, setClan, setDisciplineDots, setTrack, setTrackMax, setTrait, setTracked, type TrackedField } from "./edit";
import { readSheet } from "./read";
import { writeReceipts, type ChangeValue, type Changes, type SavedReceipt } from "./receipts";
import type { Sheet } from "./types";

const TRACKED: readonly TrackedField[] = ["hunger", "humanity.rating", "humanity.stains", "experience.earned", "experience.spent"];
const TRACKS = ["health", "willpower"] as const;
const PARTS = ["superficial", "aggravated", "max"] as const;

/** Every tracked value of a sheet, by path. */
function valuesOf(s: Sheet): Record<string, ChangeValue> {
  const v: Record<string, ChangeValue> = {
    hunger: s.tracking.hunger,
    "humanity.rating": s.tracking.humanity.rating,
    "humanity.stains": s.tracking.humanity.stains,
    "experience.earned": s.tracking.experience.earned,
    "experience.spent": s.tracking.experience.spent,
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

/** Older's before, newer's after; a value back where it began drops out. */
export function mergeChanges(older: Changes, newer: Changes): Changes {
  const out: Changes = { ...older };
  for (const [k, [b, a]] of Object.entries(newer)) {
    const start = k in older ? older[k][0] : b;
    if (start === a) delete out[k];
    else out[k] = [start, a];
  }
  return out;
}

const words = (key: string) => key.split("_").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
const LABELS: Record<string, string> = {
  hunger: "Hunger",
  "humanity.rating": "Humanity",
  "humanity.stains": "Stains",
  "experience.earned": "Experience",
  "experience.spent": "Spent",
  blood_potency: "Blood Potency",
  clan: "Clan",
};

/** "Stealth", "Health superficial", "Dominate", "Clan". */
export function changeLabel(path: string): string {
  if (path in LABELS) return LABELS[path];
  const [head, key, tail] = path.split(".");
  if (head === "health" || head === "willpower") return `${words(head)} ${key}`;
  if (head === "disciplines" && tail === "dots") return words(key);
  return words(key ?? head);
}

export function describeChanges(changes: Changes): string {
  return Object.entries(changes).map(([k, [b, a]]) => `${changeLabel(k)} ${b} → ${a}`).join(", ");
}

/** Sets one path to `value` in `text`, reading the current sheet for the other half of a track. */
function setPath(text: string, path: string, value: ChangeValue): string {
  if ((TRACKED as readonly string[]).includes(path)) return setTracked(text, path as TrackedField, Number(value));
  if (path === "clan") return setClan(text, String(value));
  if (path === "blood_potency") return setBloodPotency(text, Number(value));
  const [head, key, tail] = path.split(".");
  if (head === "health" || head === "willpower") {
    if (key === "max") return setTrackMax(text, head, Number(value));
    const r = readSheet(text);
    if (!r.ok) throw new Error(r.error.message);
    const t = r.sheet.tracking[head];
    return setTrack(text, head, { superficial: t.superficial, aggravated: t.aggravated, [key]: Number(value) });
  }
  if (head === "attributes" || head === "skills") return setTrait(text, head, key, Number(value));
  if (head === "disciplines" && tail === "dots") return setDisciplineDots(text, key, Number(value));
  throw new Error(`Unknown change ${path}`);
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
  const now = valuesOf(r.sheet);
  const changes = Object.entries(last.changes ?? {});
  for (const [path, [, after]] of changes) {
    if (now[path] !== after) {
      const shown = path in now ? now[path] : "gone";
      return { ok: false, message: `${changeLabel(path)} is ${shown} now, not ${after}, so \`undo\` stops here` };
    }
  }
  let out = text;
  try {
    for (const [path, [before]] of changes) out = setPath(out, path, before);
  } catch {
    return { ok: false, message: "That change can't be taken back in this file, so `undo` stops here" };
  }
  return { ok: true, text: writeReceipts(out, list.slice(0, -1)), undone: last };
}
