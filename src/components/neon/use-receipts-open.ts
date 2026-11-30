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

/** True where the receipts live in their own side column (the CSS breakpoint in neon.css). */
export function hasSideColumn(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(min-width: 760px)").matches;
}

export function useReceiptsOpen(): { open: boolean; toggle(): void; show(): void } {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  return { open: value, toggle: () => setOpen(!value), show: () => !value && setOpen(true) };
}
