"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether receipts show Dark Pack dice symbols instead of numbers (More → Settings).
 * A per-device choice in localStorage ("kk.diceSymbols": "on" | "off"); off when unset or unreadable.
 * Shaped like use-receipts-open.ts.
 */
const KEY = "kk.diceSymbols";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

let on: boolean | null = null;

function setOn(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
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

export function useDiceSymbols(): { on: boolean; toggle(): void } {
  const value = useSyncExternalStore(subscribe, snapshot, () => false);
  return { on: value, toggle: () => setOn(!value) };
}
