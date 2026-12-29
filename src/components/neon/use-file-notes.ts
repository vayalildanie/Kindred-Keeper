"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether "Notes on your file" shows on Core, Powers, Story and after an import (More → Settings, 2.0).
 * A per-device choice in localStorage ("kk.fileNotes": "off", anything else on), never in the character's file.
 * Shaped like use-odds.ts.
 */
const KEY = "kk.fileNotes";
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

export function useFileNotes(): { on: boolean; toggle(): void } {
  const value = useSyncExternalStore(subscribe, snapshot, () => true);
  return { on: value, toggle: () => setOn(!value) };
}
