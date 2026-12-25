"use client";

import { useSyncExternalStore } from "react";

/** The main way of pointing is a finger: a phone or tablet, not a laptop with a touch screen. */
const QUERY = "(pointer: coarse)";

const query = () => (typeof window.matchMedia === "function" ? window.matchMedia(QUERY) : null);

function subscribe(listener: () => void) {
  const q = query();
  q?.addEventListener("change", listener);
  return () => q?.removeEventListener("change", listener);
}

/** True on touch screens; false on the server and in browsers without `matchMedia`. */
export function useTouch(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => query()?.matches ?? false,
    () => false,
  );
}
