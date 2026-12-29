"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether a reference card shows its contents or only its heading (1.14).
 * A per-device convenience in localStorage ("open" | "closed"); open when unset or unreadable.
 * Same shape as use-rail-open.ts, one value for each card.
 */
export type FoldKey = "kk.shortcuts" | "kk.commandKey" | "kk.traitCosts";

const listeners = new Set<() => void>();
const open = new Map<FoldKey, boolean>();

function read(key: FoldKey): boolean {
  try {
    return localStorage.getItem(key) !== "closed";
  } catch {
    return true;
  }
}

function snapshot(key: FoldKey): boolean {
  const known = open.get(key);
  if (known !== undefined) return known;
  const now = read(key);
  open.set(key, now);
  return now;
}

function setOpen(key: FoldKey, next: boolean) {
  open.set(key, next);
  try {
    localStorage.setItem(key, next ? "open" : "closed");
  } catch {
    // Storage blocked: the choice lasts until the card is next shown.
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    // Re-read on the next mount, so a fresh page (or test) sees what storage holds now.
    if (listeners.size === 0) open.clear();
  };
}

export function useFold(key: FoldKey): { open: boolean; toggle(): void } {
  const value = useSyncExternalStore(subscribe, () => snapshot(key), () => true);
  return { open: value, toggle: () => setOpen(key, !value) };
}
