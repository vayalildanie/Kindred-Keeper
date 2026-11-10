import type { Box } from "./ratings";

export function healthMax(stamina: number): number {
  return stamina + 3;
}

export function willpowerMax(composure: number, resolve: number): number {
  return composure + resolve;
}

/** Keeps existing marks, pads with empty boxes, truncates from the end. */
export function resizeTrack(track: Box[], length: number): Box[] {
  return Array.from({ length: Math.max(0, length) }, (_, i) => track[i] ?? "");
}
