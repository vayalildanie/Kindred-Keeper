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
import { setClan, setTrack, setTrackMax, setTracked, setTrait, type TrackName } from "@/lib/sheet/edit";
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

export interface SheetActions {
  setTrait(group: "attributes" | "skills", key: string, value: number): void;
  setHunger(value: number): void;
  setTrack(track: TrackName, counts: { superficial: number; aggravated: number }): void;
  setTrackMax(track: TrackName, max: number): void;
  setHumanity(rating: number): void;
  setStains(stains: number): void;
  setXpEarned(earned: number): void;
  /** Writes `clan:` (a label such as "Brujah"); only while unlocked. */
  setClan(label: string): void;
  /** Replaces the text (command results); ignored if it does not open. */
  /** Replaces the whole text (commands, undo). "refused" when it wouldn't open: nothing changes and `editError` says why. */
  applyText(text: string): "saved" | "unsaved" | "refused";
  setLocked(locked: boolean): void;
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
  actions: SheetActions;
}

export const STARTER_TEXT = "name: New character\nclan: Caitiff\n";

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
      return { storageKey: key, ...p, locked, saveState: "saved", editError: null };
    }
  }
  const key = tryCreate(STARTER_TEXT);
  if (key !== null) setActiveKey(key);
  const p = (key !== null && loadKey(key)) || parsed(STARTER_TEXT)!;
  return { storageKey: key, ...p, locked, saveState: key === null ? "unsaved" : "saved", editError: null };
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

  function edit(change: (text: string, sheet: Sheet) => string) {
    const s = current();
    let next: string;
    try {
      next = change(s.text, s.sheet);
    } catch (e) {
      commit({ ...s, editError: editErrorMessage(e) });
      return;
    }
    commit({ ...persist(s, next), editError: null });
  }

  /** A build value: ignored while locked. */
  function build(change: (text: string, sheet: Sheet) => string) {
    if (!current().locked) edit(change);
  }

  const actions: SheetActions = {
    setTrait: (group, key, value) => build((t) => setTrait(t, group, key, clamp(value, group === "attributes" ? 1 : 0, 5))),
    setHunger: (value) => edit((t) => setTracked(t, "hunger", clamp(value, 0, 5))),
    setTrack: (track, counts) =>
      edit((t, sheet) => {
        const max = sheet.tracking[track].max;
        const aggravated = clamp(counts.aggravated, 0, max);
        return setTrack(t, track, { aggravated, superficial: clamp(counts.superficial, 0, max - aggravated) });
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
    setClan: (label) => build((t) => setClan(t, label)),
    applyText: (text) => {
      if (parsed(text) === null) {
        commit({ ...current(), editError: "That change would leave a file that doesn't open, so nothing changed." });
        return "refused";
      }
      edit(() => text);
      return current().saveState === "saved" ? "saved" : "unsaved";
    },
    setLocked: (locked) => {
      storeLocked(locked);
      commit({ ...current(), locked });
    },
    switchTo: (storageKey) => {
      const p = loadKey(storageKey);
      if (p === null) return false;
      setActiveKey(storageKey);
      commit({ ...current(), storageKey, ...p, saveState: "saved", editError: null });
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
