"use client";

import { useState } from "react";
import type { TimedEntry } from "./use-roll-log";

export interface ReceiptFocus {
  /** The one receipt shown in full, or null when every receipt is a one-line summary. */
  id: number | null;
  set(id: number | null): void;
}

/**
 * Which receipt is in focus. The newest entry is, until the player taps another one (or dismisses it); any change to
 * the newest entry (a new command, `undo`, `clear`) hands the focus back to the newest. Pure derivation, no effects.
 */
export function useReceiptFocus(entries: TimedEntry[]): ReceiptFocus {
  const newest = entries[0]?.id ?? null;
  const [picked, setPicked] = useState<{ newest: number | null; choice: number | null }>({ newest: null, choice: null });
  const id = newest !== null && picked.newest === newest ? picked.choice : newest;
  return { id, set: (choice) => setPicked({ newest, choice }) };
}
