"use client";

/**
 * The active character as YAML text plus its parsed sheet. Every action edits the text
 * with the comment-preserving editor (src/lib/sheet/edit.ts), re-reads it and saves it
 * synchronously; a failed save keeps the change in memory with saveState "unsaved".
 *
 * Lock (v1.01): play values (Hunger, Health and Willpower damage, Humanity, stains) always
 * change and save at once, like an auto-save. Build values (dots, maximums, experience,
 * clan) change only while unlocked; their actions do nothing while locked.
 */
import { useState, useSyncExternalStore } from "react";
import { blankSheetText } from "@/lib/sheet/blank";
import { setBloodPotency, setClan, setDisciplineDots, setTrack, setTrackMax, setTracked, setTrait, type TrackName } from "@/lib/sheet/edit";
import { priceChanges, totalCost } from "@/lib/rules/xp";
import { canonicalKey } from "@/lib/sheet/names";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet, Warning } from "@/lib/sheet/types";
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

/**
 * One tap on the sheet (any action but `applyText`) that changed the text. The roll log turns these into undo steps,
 * so a tap between commands joins the undo history instead of ending it. Loading a character starts the list afresh.
 */
export interface Tap {
  /** Increases with every tap, across characters, so the roll log can tell which taps it has already taken. */
  seq: number;
  /** What the tap set, for the undo note: "Hunger 4", "Health 2 superficial, 1 aggravated". */
  label: string;
  before: string;
  after: string;
}

/** Taps kept: as many as the undo history holds. */
export const TAP_LIMIT = 30;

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
  /** Writes `clan:` (a label such as "Brujah"); only while unlocked. */
  setClan(label: string): void;
  /** Blood Potency, 0 to 10; only while unlocked. */
  setBloodPotency(value: number): void;
  /** Replaces the text (command results); ignored if it does not open. */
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
  /** The latest taps on this character, oldest first (at most TAP_LIMIT). */
  taps: readonly Tap[];
  /** The spending session (the sheet and `spent` when it began), or null when off. Never saved. */
  spending: Spending | null;
  actions: SheetActions;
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

function loadInitial(): State {
  const locked = getLocked();
  const candidates = [getActiveKey(), ...listSheets().map((s) => s.storageKey)].filter((k): k is string => k !== null);
  for (const key of candidates) {
    const p = loadKey(key);
    if (p) {
      setActiveKey(key);
      return { storageKey: key, ...p, locked, saveState: "saved", editError: null, taps: [], spending: null };
    }
  }
  const key = tryCreate(STARTER_TEXT);
  if (key !== null) setActiveKey(key);
  const p = (key !== null && loadKey(key)) || parsed(STARTER_TEXT)!;
  return { storageKey: key, ...p, locked, saveState: key === null ? "unsaved" : "saved", editError: null, taps: [], spending: null };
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

  let seq = 0;

  /** Changes the text. With `label` (a tap) a change that took is added to `taps`, named from the new sheet. */
  function edit(change: (text: string, sheet: Sheet) => string, label?: (sheet: Sheet) => string) {
    const s = current();
    let next: string;
    try {
      next = change(s.text, s.sheet);
    } catch (e) {
      commit({ ...s, editError: editErrorMessage(e) });
      return;
    }
    const saved = persist(s, next);
    const tapped = label !== undefined && saved.text !== s.text;
    const taps = tapped ? [...s.taps.slice(-(TAP_LIMIT - 1)), { seq: ++seq, label: label(saved.sheet), before: s.text, after: saved.text }] : s.taps;
    commit({ ...saved, taps, editError: null });
  }

  /**
   * A build value: ignored while locked. While spending, the same edit also writes `spent` as the session's start
   * plus the price of start → the new sheet, so one tap (and one undo) holds the raise and its cost.
   */
  function build(change: (text: string, sheet: Sheet) => string, label: (sheet: Sheet) => string) {
    const { locked, spending } = current();
    if (locked) return;
    if (spending === null) return edit(change, label);
    edit((text, sheet) => {
      const next = change(text, sheet);
      const r = readSheet(next);
      if (!r.ok) return next;
      const spent = spending.startSpent + totalCost(priceChanges(spending.start, r.sheet));
      return r.sheet.tracking.experience.spent === spent ? next : setTracked(next, "experience.spent", spent);
    }, label);
  }

  const counts = (name: string, c: { superficial: number; aggravated: number }) => `${name} ${c.superficial} superficial, ${c.aggravated} aggravated`;
  const trackName = (track: TrackName) => (track === "health" ? "Health" : "Willpower");
  const words = (key: string) => key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

  const actions: SheetActions = {
    setTrait: (group, key, value) =>
      build(
        (t) => setTrait(t, group, key, clamp(value, group === "attributes" ? 1 : 0, 5)),
        (sheet) => `${words(key)} ${(sheet[group] as Record<string, number>)[key]}`,
      ),
    setHunger: (value) => edit((t) => setTracked(t, "hunger", clamp(value, 0, 5)), (sheet) => `Hunger ${sheet.tracking.hunger}`),
    setTrack: (track, c) =>
      edit(
        (t, sheet) => {
          const max = sheet.tracking[track].max;
          const aggravated = clamp(c.aggravated, 0, max);
          return setTrack(t, track, { aggravated, superficial: clamp(c.superficial, 0, max - aggravated) });
        },
        (sheet) => counts(trackName(track), sheet.tracking[track]),
      ),
    setTrackMax: (track, max) => build((t) => setTrackMax(t, track, clamp(max, 1, 30)), (sheet) => `${trackName(track)} max ${sheet.tracking[track].max}`),
    setHumanity: (rating) =>
      edit(
        (t, sheet) => {
          const r = clamp(rating, 0, 10);
          const next = setTracked(t, "humanity.rating", r);
          return sheet.tracking.humanity.stains > 10 - r ? setTracked(next, "humanity.stains", 10 - r) : next;
        },
        (sheet) => `Humanity ${sheet.tracking.humanity.rating}`,
      ),
    setStains: (stains) =>
      edit((t, sheet) => setTracked(t, "humanity.stains", clamp(stains, 0, 10 - sheet.tracking.humanity.rating)), (sheet) => `Stains ${sheet.tracking.humanity.stains}`),
    setXpEarned: (earned) => build((t) => setTracked(t, "experience.earned", clamp(earned, 0, 9999)), (sheet) => `Experience ${sheet.tracking.experience.earned}`),
    setClan: (label) => build((t) => setClan(t, label), (sheet) => `Clan ${sheet.clan.label}`),
    setBloodPotency: (value) => build((t) => setBloodPotency(t, clamp(value, 0, 10)), (sheet) => `Blood Potency ${sheet.bloodPotency}`),
    setDisciplineDots: (key, dots) =>
      build(
        (t) => setDisciplineDots(t, key, clamp(dots, 0, 5)),
        (sheet) => {
          const d = sheet.disciplines.find((x) => x.key === canonicalKey(key));
          return d ? `${d.label} ${d.dots}` : `${words(canonicalKey(key))} ${clamp(dots, 0, 5)}`;
        },
      ),
    applyText: (text) => {
      if (parsed(text) === null) {
        commit({ ...current(), editError: "That change would leave a file that doesn't open, so nothing changed." });
        return "refused";
      }
      edit(() => text);
      // An undo past the session's start (or a command) can leave a `spent` the session didn't write; restart the
      // session from this sheet so the next raise is priced from what the file now says, not from a stale start.
      const s = current();
      if (s.spending && s.sheet.tracking.experience.spent !== s.spending.startSpent + totalCost(priceChanges(s.spending.start, s.sheet))) {
        commit({ ...s, spending: { start: s.sheet, startSpent: s.sheet.tracking.experience.spent } });
      }
      return s.saveState === "saved" ? "saved" : "unsaved";
    },
    setLocked: (locked) => {
      storeLocked(locked);
      const s = current();
      commit({ ...s, locked, spending: locked ? null : s.spending });
    },
    setSpending: (on) => {
      const s = current();
      if (!on) return commit({ ...s, spending: null });
      if (s.locked || s.spending !== null) return;
      commit({ ...s, spending: { start: s.sheet, startSpent: s.sheet.tracking.experience.spent } });
    },
    switchTo: (storageKey) => {
      const p = loadKey(storageKey);
      if (p === null) return false;
      setActiveKey(storageKey);
      commit({ ...current(), storageKey, ...p, saveState: "saved", editError: null, taps: [], spending: null });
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
