"use client";

import { useState, useSyncExternalStore } from "react";
import { blankDocument, clampToCapacity, setAt, withHealthTrack, withWillpowerTrack } from "@/lib/progeny/document";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";
import type { Box } from "@/lib/rules/ratings";
import {
  StorageError,
  createCharacter,
  getActiveId,
  getLocked,
  listCharacters,
  loadDocument,
  saveDocument,
  setActiveId,
  setLocked as storeLocked,
} from "@/lib/storage/characters";

export type SaveState = "saved" | "unsaved";

export interface CharacterActions {
  setAttribute(id: string, value: number): void;
  setSkill(id: string, value: number): void;
  setHealth(boxes: Box[]): void;
  setWillpower(boxes: Box[]): void;
  setHunger(value: number): void;
  setLocked(locked: boolean): void;
  /** Makes a saved character active; false (and nothing changes) if it cannot be loaded. */
  switchTo(id: string): boolean;
  /** Re-reads the active character from storage, e.g. after it was deleted. */
  reload(): void;
}

export interface ActiveCharacter {
  doc: ProgenyDocument;
  /** null only while storage is unusable and the character lives in memory (R-D15). */
  id: string | null;
  locked: boolean;
  saveState: SaveState;
  actions: CharacterActions;
}

type State = Omit<ActiveCharacter, "actions">;

/** Active id if it loads, else the first readable character, else null. */
function findSaved(): { id: string; doc: ProgenyDocument } | null {
  const active = getActiveId();
  const activeDoc = active === null ? null : loadDocument(active);
  if (active !== null && activeDoc !== null) return { id: active, doc: activeDoc };
  for (const c of listCharacters()) {
    if (!c.readable) continue;
    const doc = loadDocument(c.id);
    if (doc !== null) return { id: c.id, doc };
  }
  return null;
}

/** Creates a stored character, or returns null when storage refuses it. */
function tryCreate(doc: ProgenyDocument): string | null {
  try {
    return createCharacter(doc);
  } catch (e) {
    if (e instanceof StorageError) return null;
    throw e;
  }
}

function loadInitial(): State {
  const locked = getLocked();
  const saved = findSaved();
  if (saved !== null) {
    setActiveId(saved.id);
    return { ...saved, locked, saveState: "saved" };
  }
  const doc = blankDocument();
  const id = tryCreate(doc);
  if (id !== null) setActiveId(id);
  return { doc, id, locked, saveState: id === null ? "unsaved" : "saved" };
}

/** Saves synchronously; an in-memory character is created in storage once storage works again. */
function persist(state: State, doc: ProgenyDocument): State {
  if (state.id === null) {
    const id = tryCreate(doc);
    if (id !== null) setActiveId(id);
    return { ...state, doc, id, saveState: id === null ? "unsaved" : "saved" };
  }
  const result = saveDocument(state.id, doc);
  return { ...state, doc, saveState: result.ok ? "saved" : "unsaved" };
}

interface Store {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ActiveCharacter;
  getServerSnapshot(): null;
}

/**
 * One store per hook instance. Storage is read lazily on the first client snapshot;
 * the server (and hydration) snapshot is null, so no stored data is rendered on the
 * server and the client never hydrates against a different character.
 */
function createStore(): Store {
  let snapshot: ActiveCharacter | null = null;
  const listeners = new Set<() => void>();

  function current(): ActiveCharacter {
    if (snapshot === null) snapshot = { ...loadInitial(), actions };
    return snapshot;
  }

  function commit(next: State) {
    snapshot = { ...next, actions };
    for (const l of listeners) l();
  }

  function editDoc(change: (doc: ProgenyDocument) => ProgenyDocument) {
    const state = current();
    // Clamp every result: a lowered capacity must never leave damage the importer rejects.
    commit(persist(state, clampToCapacity(change(state.doc))));
  }

  const actions: CharacterActions = {
    setAttribute: (id, value) => editDoc((d) => setAt(d, `attributes.${id}`, value)),
    setSkill: (id, value) => editDoc((d) => setAt(d, `skills.${id}`, value)),
    setHealth: (boxes) => editDoc((d) => withHealthTrack(d, boxes)),
    setWillpower: (boxes) => editDoc((d) => withWillpowerTrack(d, boxes)),
    setHunger: (value) => editDoc((d) => setAt(d, "ephemeral.hunger", value)),
    setLocked: (locked) => {
      storeLocked(locked);
      commit({ ...current(), locked });
    },
    switchTo: (id) => {
      const doc = loadDocument(id);
      if (doc === null) return false;
      setActiveId(id);
      commit({ ...current(), id, doc, saveState: "saved" });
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

/**
 * The saved character the screens edit. Returns null on the server and during
 * hydration; on the client it loads (or creates) the active character from storage.
 * Every action saves synchronously; a failed save sets `saveState: "unsaved"`.
 */
export function useActiveCharacter(): ActiveCharacter | null {
  const [store] = useState(createStore);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}
