"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the left column shows its page names, or is folded down to the icons (side-column screens only).
 * A per-device convenience in localStorage ("kk.rail": "open" | "closed"); open when unset or unreadable.
 * Same shape as use-receipts-open.ts.
 */
const KEY = "kk.rail";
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

export interface RailOpen {
  open: boolean;
  toggle(): void;
}

export function useRailOpen(): RailOpen {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  return { open: value, toggle: () => setOpen(!value) };
}
