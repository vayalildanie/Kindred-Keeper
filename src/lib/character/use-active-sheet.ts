"use client";

/**
 * The active character as YAML text plus its parsed sheet. Every action edits the text
 * with the comment-preserving editor (src/lib/sheet/edit.ts), re-reads it and saves it
 * synchronously; a failed save keeps the change in memory with saveState "unsaved".
 *
 * Lock (v1.01): play values (Hunger, Health and Willpower damage, Humanity, stains) always
 * change and save at once, like an auto-save. Build values (dots, maximums, experience,
 * clan) change only while unlocked; their actions do nothing while locked.
 *
 * Receipts (1.05): every change is recorded in the file's `receipts:` in the same edit. Locked, a tap is a `tap`
 * receipt (taps on the same values in a row merge). Unlocked, changes gather in one open receipt, `edit` or (while
 * spending) `spend`, closed by a lock, the spending switch or another character. Loading a character whose newest
 * receipt is open resumes it.
 */
import { useState, useSyncExternalStore } from "react";
import { blankSheetText } from "@/lib/sheet/blank";
import { addAdvantage, editAdvantage, removeAdvantage } from "@/lib/sheet/advantage-edits";
import { setBloodPotency, setClan, setDisciplineDots, setGeneration, setNotes, setStoryText, setTrack, setTrackMax, setTracked, setTrait, type StoryField, type TrackName } from "@/lib/sheet/edit";
import { priceChanges, totalCost } from "@/lib/rules/xp";
import { describeChanges, diffLists, diffSheets, mergeChanges, undoLast } from "@/lib/sheet/changes";
import { diffStory, isSectionPath } from "@/lib/sheet/story-changes";
import { readLists, rebuildDisciplines, type Entry, type ListName } from "@/lib/sheet/disciplines-section";
import { GENERATIONS, THIN_BLOOD_GENERATIONS, bloodPotencyLimits, specialtyLimit } from "@/lib/sheet/limits";
import { addConviction, addSpecialty, removeConviction, removeSpecialty } from "@/lib/sheet/list-edits";
import { canonicalKey } from "@/lib/sheet/names";
import { findEntry } from "@/lib/powers/list";
import { PREDATOR_TYPES } from "@/lib/predators/list";
import { readSheet } from "@/lib/sheet/read";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import { closeOpenReceipts, writeReceipts, type Changes, type SavedReceipt } from "@/lib/sheet/receipts";
import type { Sheet, Warning } from "@/lib/sheet/types";
import { nextNo, stamp } from "@/lib/rules/receipt-entry";
import {
  StorageError,
  createSheet,
  getActiveKey,
  getLocked,
  listSheets,
  loadText,
  saveText,
  setActiveKey,
  setLocked as storeLocked,
} from "@/lib/storage/sheets";

export type SaveState = "saved" | "unsaved";

export interface SheetActions {
  setTrait(group: "attributes" | "skills", key: string, value: number): void;
  setHunger(value: number): void;
  setTrack(track: TrackName, counts: { superficial: number; aggravated: number }): void;
  setTrackMax(track: TrackName, max: number): void;
  setHumanity(rating: number): void;
  setStains(stains: number): void;
  setXpEarned(earned: number): void;
  /** A Discipline's dots, 0 to 5 (`key` in any spelling); only while unlocked. */
  setDisciplineDots(key: string, dots: number): void;
  /**
   * 1.05 part B: a Discipline's dots and its powers and rites in one change (one tap), rebuilding the disciplines
   * section. Added names are written from the power list (`name`, `level`, and `requires` for an amalgam).
   */
  editDiscipline(key: string, edit: DisciplineChange): void;
  /** Writes `clan:` (a label such as "Brujah"); only in ordinary editing. Thin-blood sets Blood Potency to 0 too. */
  setClan(label: string): void;
  /**
   * 1.14: 4 to 16 (a thin-blood 14 to 16), or null for not set; only in ordinary editing. Blood Potency moves into the
   * new range in the same change.
   */
  setGeneration(value: number | null): void;
  /** Blood Potency, within what the generation allows; only while unlocked. From outside, only toward it. */
  setBloodPotency(value: number): void;
  /** Play journal `notes:`; editable in all modes, saved immediately outside receipts/XP history. */
  setNotes(value: string): void;
  /** Story identity fields (`concept`, `sire`, `ambition`, `desire`); only in ordinary unlocked editing. */
  setStoryField(field: StoryField, value: string): void;
  /** Predator Type (`predator_type`); listed reference name or null to clear, only in ordinary editing for non-Thin-bloods. */
  setPredatorType(name: string | null): void;
  /**
   * Adds a merit, background, loresheet or flaw (1.13); only while unlocked or spending. While spending it's charged
   * (3 per dot, a flaw 0) and marked `from: play`. `thinBlood` (1.14) marks a thin-blood's own merit or flaw, in
   * ordinary editing.
   */
  addAdvantage(section: AdvantageSection, entry: { name: string; dots: number; note: string; thinBlood?: boolean }): boolean;
  /**
   * Changes one entry's dots (1 to 6) or name in place (1.14); only while unlocked. While spending, dots are charged
   * like new ones and the name can't change. False when nothing could change.
   */
  editAdvantage(section: AdvantageSection, name: string, change: { name?: string; dots?: number }): boolean;
  /** Removes a named merit, background, loresheet, or flaw; only while unlocked or spending. */
  removeAdvantage(section: AdvantageSection, name: string): void;
  /**
   * A Skill's specialties (1.13); only while unlocked. 1.14: false when the skill holds no more (one per dot, Craft 5);
   * while spending, 3 each, with a free first one in some skills.
   */
  addSpecialty(skill: string, name: string): boolean;
  removeSpecialty(skill: string, name: string): void;
  /** Convictions (1.13), each with its touchstone or none (""); while unlocked, spending included. Always free. */
  addConviction(conviction: string, touchstone: string): boolean;
  /** `index` counts the convictions as the sheet lists them. */
  removeConviction(index: number): void;
  /** Replaces the whole text (commands, undo). "refused" when it wouldn't open: nothing changes and `editError` says why. */
  applyText(text: string): "saved" | "unsaved" | "refused";
  setLocked(locked: boolean): void;
  /**
   * Turns spending experience on or off. On (only while unlocked) it remembers the sheet and `spent` as the start;
   * every build change after that rewrites `spent` as the start plus the price of start → now, in the same tap.
   */
  setSpending(on: boolean): void;
  /** Makes a stored character active; false (and nothing changes) if it cannot be read. */
  switchTo(storageKey: string): boolean;
  /** Re-reads the active character from storage (after import or delete). */
  reload(): void;
}

export interface ActiveSheet {
  /** null only while storage is unusable and the character lives in memory. */
  storageKey: string | null;
  text: string;
  sheet: Sheet;
  warnings: Warning[];
  locked: boolean;
  saveState: SaveState;
  /** Why the last tap changed nothing (a value written in a shape the editor can't change), else null. */
  editError: string | null;
  /** The spending session (the sheet and `spent` when it began), or null when off. Its receipt is open in the file. */
  spending: Spending | null;
  actions: SheetActions;
}

export interface DisciplineChange {
  dots?: number;
  add?: { list: ListName; names: string[] }[];
  remove?: { list: ListName; names: string[] }[];
}

/** A list entry for a name picked from the power list; a name not in it is written as a name alone. */
function entryFor(name: string): Entry {
  const e = findEntry(name);
  if (!e) return { name };
  return { name, level: e.level, ...(e.amalgam ? { requires: e.amalgam } : {}) };
}

const levelOf = (name: string) => findEntry(name)?.level ?? null;

/** The text after `change` to Discipline `key`, through the section rebuild. */
function changeDiscipline(text: string, key: string, change: DisciplineChange): string {
  const k = canonicalKey(key);
  const lists = readLists(text);
  const next: Partial<Record<ListName, Entry[]>> = {};
  for (const { list, names } of change.remove ?? []) {
    next[list] = (next[list] ?? lists[`${k}.${list}`] ?? []).filter((e) => !names.includes(e.name));
  }
  for (const { list, names } of change.add ?? []) {
    const cur = next[list] ?? lists[`${k}.${list}`] ?? [];
    next[list] = [...cur, ...names.filter((n) => !cur.some((e) => e.name === n)).map(entryFor)];
  }
  return rebuildDisciplines(text, { [k]: { ...(change.dots !== undefined ? { dots: clamp(change.dots, 0, 5) } : {}), lists: next } }, levelOf);
}

/**
 * The text with Blood Potency at the value nearest to `was` that the clan and generation in it allow. `was` is what
 * the sheet showed before the change: a blank line already reads as the new generation's default.
 */
function withinLimits(text: string, was: number): string {
  const r = readSheet(text);
  if (!r.ok) return text;
  const { min, max } = bloodPotencyLimits(r.sheet);
  const allowed = clamp(was, min, max);
  return allowed === r.sheet.bloodPotency ? text : setBloodPotency(text, allowed);
}

export interface Spending {
  start: Sheet;
  startSpent: number;
}

export const STARTER_TEXT = blankSheetText();

type State = Omit<ActiveSheet, "actions">;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

function parsed(text: string): Pick<State, "text" | "sheet" | "warnings"> | null {
  const r = readSheet(text);
  return r.ok ? { text, sheet: r.sheet, warnings: r.warnings } : null;
}

/** Plain words for an editor refusal, e.g. "tracking.hunger holds a section, not a value". */
export function editErrorMessage(e: unknown): string {
  const detail = e instanceof Error ? e.message : String(e);
  const what = /^([\w.]+) holds a section/.exec(detail)?.[1] ?? "that value";
  return `Can't change ${what}: your file writes it in a shape the app doesn't edit. Export, fix it in a text editor, then import.`;
}

function tryCreate(text: string): string | null {
  try {
    return createSheet(text);
  } catch (e) {
    if (e instanceof StorageError) return null;
    throw e;
  }
}

function loadKey(storageKey: string): Pick<State, "text" | "sheet" | "warnings"> | null {
  const text = loadText(storageKey);
  return text === null ? null : parsed(text);
}

/** The newest receipt, if it is still open (an editing stretch or spending session not yet closed). */
const openReceipt = (sheet: Sheet): SavedReceipt | null => {
  const last = sheet.receipts[sheet.receipts.length - 1];
  return last?.open ? last : null;
};

/** The sheet as it was before the open spend receipt: its changes undone (read only, never saved). */
function spendingFrom(p: Pick<State, "text" | "sheet">): Spending | null {
  const open = openReceipt(p.sheet);
  if (open?.kind !== "spend") return null;
  const back = undoLast(p.text);
  const r = back.ok ? readSheet(back.text) : null;
  const start = r?.ok ? r.sheet : p.sheet;
  return { start, startSpent: start.tracking.experience.spent };
}

/** A loaded character's state: an open receipt resumes its stretch or session, unlocked. */
function opened(storageKey: string | null, p: Pick<State, "text" | "sheet" | "warnings">, saveState: SaveState): State {
  const resume = openReceipt(p.sheet) !== null;
  if (resume) storeLocked(false);
  return { storageKey, ...p, locked: resume ? false : getLocked(), saveState, editError: null, spending: spendingFrom(p) };
}

function loadInitial(): State {
  const candidates = [getActiveKey(), ...listSheets().map((s) => s.storageKey)].filter((k): k is string => k !== null);
  for (const key of candidates) {
    const p = loadKey(key);
    if (p) {
      setActiveKey(key);
      return opened(key, p, "saved");
    }
  }
  const key = tryCreate(STARTER_TEXT);
  if (key !== null) setActiveKey(key);
  const p = (key !== null && loadKey(key)) || parsed(STARTER_TEXT)!;
  return opened(key, p, key === null ? "unsaved" : "saved");
}

function persist(state: State, text: string): State {
  const p = parsed(text);
  if (p === null) return state;
  if (state.storageKey === null) {
    const key = tryCreate(text);
    if (key !== null) setActiveKey(key);
    const stored = key !== null ? loadKey(key) : null;
    return { ...state, ...(stored ?? p), storageKey: key, saveState: key === null ? "unsaved" : "saved" };
  }
  const result = saveText(state.storageKey, text);
  return { ...state, ...p, saveState: result.ok ? "saved" : "unsaved" };
}

/** A spending session's result line: what was bought and what it cost. */
function spendResult(spending: Spending, now: Sheet, changes: Changes): string {
  const bought = priceChanges(spending.start, now);
  if (bought.length === 0) return `Spending session, nothing bought: ${describeChanges(changes)}`;
  const items = bought.map((b) => (b.cost === null ? b.label : `${b.label} (${b.cost} XP)`)).join(", ");
  // Powers, rites, removed advantages and flaws, and convictions cost nothing on their own, so priceChanges leaves them out: name them here.
  const lists = Object.fromEntries(Object.entries(changes).filter(([k, [before]]) => Array.isArray(before) || isSectionPath(k)));
  const names = new Set(bought.map((b) => b.label.replace(/^(?:Flaw|Specialty): /, "").replace(/ (?:\d+ → \d+|\(free first one\))$/, "").toLowerCase()));
  const isBought = (name: string) => names.has(name.toLowerCase());
  const picked = describeChanges(lists, isBought);
  return `${items}. ${totalCost(bought)} spent${picked && `. ${picked}`}`;
}

/**
 * `next` with this change recorded in its receipts: a tap while locked (merged into the newest tap on the same
 * values), else the open `edit` or `spend` receipt, created on the first change. A change that ends back where its
 * receipt began removes that receipt.
 */
function recorded(s: State, next: string): string {
  const r = readSheet(next);
  if (!r.ok) return next;
  const changes = { ...diffSheets(s.sheet, r.sheet), ...diffLists(s.text, next), ...diffStory(s.text, next) };
  if (Object.keys(changes).length === 0) return next;
  const list = [...r.sheet.receipts];
  const last = list[list.length - 1];
  const same = (a: Changes, b: Changes) => Object.keys(a).sort().join() === Object.keys(b).sort().join();
  let target: SavedReceipt;
  if (s.locked) {
    target = last?.kind === "tap" && !last.open && last.changes && same(last.changes, changes)
      ? list.pop()!
      : { no: nextNo(list), time: stamp(new Date()), kind: "tap", input: "", result: "" };
  } else {
    const kind = s.spending ? "spend" : "edit";
    target = last?.open && last.kind === kind
      ? list.pop()!
      : { no: nextNo(list), time: stamp(new Date()), kind, input: kind === "spend" ? "spending session" : "editing", result: "", open: true };
  }
  const merged = mergeChanges(target.changes ?? {}, changes);
  if (Object.keys(merged).length > 0) {
    const words = describeChanges(merged);
    const result = target.kind === "tap" ? `Tap: ${words}` : target.kind === "spend" ? spendResult(s.spending!, r.sheet, merged) : `Edited while unlocked: ${words}`;
    list.push({ ...target, changes: merged, result, ...(target.kind === "tap" ? { input: words } : {}) });
  }
  return writeReceipts(next, list);
}

interface Store {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ActiveSheet;
  getServerSnapshot(): null;
}

function createStore(): Store {
  let snapshot: ActiveSheet | null = null;
  const listeners = new Set<() => void>();

  const current = (): ActiveSheet => (snapshot ??= { ...loadInitial(), actions });

  function commit(next: State) {
    snapshot = { ...next, actions };
    for (const l of listeners) l();
  }

  /** Changes the text and records the change as a receipt, in the same edit. False when the file can't take it. */
  function edit(change: (text: string, sheet: Sheet) => string): boolean {
    const s = current();
    let next: string;
    try {
      next = recorded(s, change(s.text, s.sheet));
    } catch (e) {
      commit({ ...s, editError: editErrorMessage(e) });
      return false;
    }
    commit({ ...persist(s, next), editError: null });
    return true;
  }

  /** Writes the active character with any open receipt closed (a lock, the spending switch, another character). */
  function closeOpen(): State {
    const s = current();
    const closed = closeOpenReceipts(s.text);
    return closed === s.text ? s : persist(s, closed);
  }

  /**
   * A build value: ignored while locked. While spending, the same edit also writes `spent` as the session's start
   * plus the price of start → the new sheet, so one change (and one receipt) holds the raise and its cost.
   */
  function build(change: (text: string, sheet: Sheet) => string): boolean {
    const { locked, spending } = current();
    if (locked) return false;
    if (spending === null) return edit(change);
    return edit((text, sheet) => {
      const next = change(text, sheet);
      const r = readSheet(next);
      if (!r.ok) return next;
      const spent = spending.startSpent + totalCost(priceChanges(spending.start, r.sheet));
      return r.sheet.tracking.experience.spent === spent ? next : setTracked(next, "experience.spent", spent);
    });
  }

  const actions: SheetActions = {
    setTrait: (group, key, value) => build((t) => setTrait(t, group, key, clamp(value, group === "attributes" ? 1 : 0, 5))),
    setHunger: (value) => edit((t) => setTracked(t, "hunger", clamp(value, 0, 5))),
    setTrack: (track, c) =>
      edit((t, sheet) => {
        const max = sheet.tracking[track].max;
        const aggravated = clamp(c.aggravated, 0, max);
        return setTrack(t, track, { aggravated, superficial: clamp(c.superficial, 0, max - aggravated) });
      }),
    setTrackMax: (track, max) => build((t) => setTrackMax(t, track, clamp(max, 1, 30))),
    setHumanity: (rating) =>
      edit((t, sheet) => {
        const r = clamp(rating, 0, 10);
        const next = setTracked(t, "humanity.rating", r);
        return sheet.tracking.humanity.stains > 10 - r ? setTracked(next, "humanity.stains", 10 - r) : next;
      }),
    setStains: (stains) => edit((t, sheet) => setTracked(t, "humanity.stains", clamp(stains, 0, 10 - sheet.tracking.humanity.rating))),
    setXpEarned: (earned) => build((t) => setTracked(t, "experience.earned", clamp(earned, 0, 9999))),
    setClan: (label) => {
      if (current().spending !== null) return;
      build((t, sheet) => {
        const next = setClan(t, label);
        const r = readSheet(next);
        if (!r.ok) return next;
        if (r.sheet.clan.kind === "thin-blood") return withinLimits(next, sheet.bloodPotency);
        // Leaving Thin-blood: 0 was the clan's, not a choice, so start from 1 (2.0).
        return sheet.clan.kind === "thin-blood" ? withinLimits(next, 1) : next;
      });
    },
    setStoryField: (field, value) => {
      if (current().spending !== null) return;
      build((t) => setStoryText(t, field, value));
    },
    setPredatorType: (name) => {
      const s = current();
      if (s.locked || s.spending !== null || s.sheet.clan.kind === "thin-blood") return;
      if (name !== null && !PREDATOR_TYPES.some((p) => p.name === name)) {
        commit({ ...s, editError: `"${name}" is not a listed predator type.` });
        return;
      }
      build((t) => setStoryText(t, "predator_type", name ?? ""));
    },
    setGeneration: (value) => {
      const s = current();
      const choices = s.sheet.clan.kind === "thin-blood" ? THIN_BLOOD_GENERATIONS : GENERATIONS;
      if (s.spending !== null || (value !== null && !choices.includes(value))) return;
      build((t, sheet) => withinLimits(setGeneration(t, value), sheet.bloodPotency));
    },
    setBloodPotency: (value) =>
      build((t, sheet) => {
        const { min, max } = bloodPotencyLimits(sheet);
        const now = sheet.bloodPotency;
        return setBloodPotency(t, clamp(value, Math.min(min, now), Math.max(max, now)));
      }),
    setNotes: (value) => {
      const s = current();
      let next: string;
      try {
        next = setNotes(s.text, value);
      } catch (e) {
        commit({ ...s, editError: editErrorMessage(e) });
        return;
      }
      commit({ ...persist(s, next), editError: null });
    },
    setDisciplineDots: (key, dots) => build((t) => setDisciplineDots(t, key, clamp(dots, 0, 5))),
    editDiscipline: (key, change) => build((t) => changeDiscipline(t, key, change)),
    addAdvantage: (section, { thinBlood, ...entry }) => {
      const { spending, sheet } = current();
      const from = spending !== null ? "play" : thinBlood && sheet.clan.kind === "thin-blood" ? "thin_blood" : null;
      return build((t) => addAdvantage(t, section, { ...entry, from }));
    },
    editAdvantage: (section, name, change) => {
      if (change.name !== undefined && current().spending !== null) return false;
      return build((t) => editAdvantage(t, section, name, change));
    },
    removeAdvantage: (section, name) => build((t) => removeAdvantage(t, section, name)),
    addSpecialty: (skill, name) => {
      const { sheet } = current();
      const key = canonicalKey(skill);
      if ((sheet.specialties[key] ?? []).length >= specialtyLimit(key, sheet.skills[key] ?? 0)) return false;
      return build((t) => addSpecialty(t, skill, name));
    },
    removeSpecialty: (skill, name) => build((t) => removeSpecialty(t, skill, name)),
    addConviction: (conviction, touchstone) => build((t) => addConviction(t, conviction, touchstone)),
    removeConviction: (index) => build((t) => removeConviction(t, index)),
    applyText: (text) => {
      if (parsed(text) === null) {
        commit({ ...current(), editError: "That change would leave a file that doesn't open, so nothing changed." });
        return "refused";
      }
      const s = persist(current(), text);
      commit({ ...s, editError: null });
      return s.saveState === "saved" ? "saved" : "unsaved";
    },
    setLocked: (locked) => {
      storeLocked(locked);
      const s = locked ? closeOpen() : current();
      commit({ ...s, locked, spending: locked ? null : s.spending });
    },
    setSpending: (on) => {
      const s = current();
      if (!on) {
        if (s.spending === null) return;
        return commit({ ...closeOpen(), spending: null });
      }
      if (s.locked || s.spending !== null) return;
      const closed = closeOpen();
      commit({ ...closed, spending: { start: closed.sheet, startSpent: closed.sheet.tracking.experience.spent } });
    },
    switchTo: (storageKey) => {
      const p = loadKey(storageKey);
      if (p === null) return false;
      if (current().storageKey !== storageKey) closeOpen();
      setActiveKey(storageKey);
      commit(opened(storageKey, loadKey(storageKey) ?? p, "saved"));
      return true;
    },
    reload: () => commit(loadInitial()),
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: current,
    getServerSnapshot: () => null,
  };
}

/** The active character; null on the server and during hydration. */
export function useActiveSheet(): ActiveSheet | null {
  const [store] = useState(createStore);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
