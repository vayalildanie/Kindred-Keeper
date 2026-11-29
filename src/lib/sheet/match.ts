/**
 * Matching a re-imported file to stored characters by tracking.id (option B):
 * no id → new; same id and name → replace; same id, new name → ask; unknown id → new.
 */
import { newId, writeId } from "./edit";
import type { Sheet } from "./types";

export interface StoredRef {
  storageKey: string;
  id: string;
  name: string;
}

export type MatchDecision =
  | { kind: "new" }
  | { kind: "replace"; storageKey: string }
  | { kind: "ask-renamed"; storageKey: string; oldName: string };

export function matchImport(sheet: Sheet, stored: readonly StoredRef[]): MatchDecision {
  const id = sheet.tracking.id;
  if (id === null) return { kind: "new" };
  const hit = stored.find((s) => s.id === id);
  if (!hit) return { kind: "new" };
  if (hit.name.trim() === sheet.name.trim()) return { kind: "replace", storageKey: hit.storageKey };
  return { kind: "ask-renamed", storageKey: hit.storageKey, oldName: hit.name };
}

/** For "New" after the rename question: the same text with a fresh id. */
export function asNewCopy(text: string): string {
  return writeId(text, newId());
}
