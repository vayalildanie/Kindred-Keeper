"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether Export keeps the character's receipts (More → Settings, 1.05).
 * A per-device choice in localStorage ("kk.includeReceipts": "0" off, anything else on); on when unset or unreadable.
 * Shaped like use-dice-symbols.ts.
 */
const KEY = "kk.includeReceipts";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

let on: boolean | null = null;

function setOn(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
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
    if (listeners.size === 0) on = null;
  };
}

const snapshot = () => (on ??= read());

export function useIncludeReceipts(): { on: boolean; toggle(): void } {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  return { on: value, toggle: () => setOn(!value) };
}
