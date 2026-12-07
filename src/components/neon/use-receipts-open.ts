"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the receipts are unfolded (the side panel, and the block on Core on phones).
 * A per-device convenience in localStorage ("kk.receipts": "open" | "closed"); open when unset or unreadable.
 */
const KEY = "kk.receipts";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "closed";
  } catch {
    return true;
  }
}

let open: boolean | null = null;

function setOpen(next: boolean) {
  open = next;
  try {
    localStorage.setItem(KEY, next ? "open" : "closed");
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    // Re-read on the next mount, so a fresh page (or test) sees what storage holds now.
    if (listeners.size === 0) open = null;
  };
}

const snapshot = () => (open ??= read());

/**
 * Screens this wide or wider have the side column; narrower ones are phones. neon.css repeats the number in its media
 * queries (760px and 759px); tests/unit/neon/breakpoint.test.ts keeps them in step.
 */
export const SIDE_COLUMN_PX = 760;
export const SIDE_COLUMN_QUERY = `(min-width: ${SIDE_COLUMN_PX}px)`;

/** True where the receipts live in their own side column. */
export function hasSideColumn(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(SIDE_COLUMN_QUERY).matches;
}

export interface ReceiptsOpen {
  open: boolean;
  /** While spending experience (1.05) the receipts are put away: no list, no line, no "Show receipts" tab. */
  hidden: boolean;
  toggle(): void;
  show(): void;
}

/** While `spending`, reads as folded and hidden without touching the stored choice, which applies again afterwards. */
export function useReceiptsOpen({ spending }: { spending: boolean } = { spending: false }): ReceiptsOpen {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  if (spending) return { open: false, hidden: true, toggle: () => {}, show: () => {} };
  return { open: value, hidden: false, toggle: () => setOpen(!value), show: () => !value && setOpen(true) };
}
