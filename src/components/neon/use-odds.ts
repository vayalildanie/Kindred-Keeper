"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether "About to roll" shows the odds of a roll with a difficulty (More → Settings, 1.12).
 * A per-device choice in localStorage ("kk.odds": "off", anything else on); on when unset or unreadable.
 * Shaped like use-dice-symbols.ts.
 */
const KEY = "kk.odds";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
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

export function useOdds(): { on: boolean; toggle(): void } {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  return { on: value, toggle: () => setOn(!value) };
}
