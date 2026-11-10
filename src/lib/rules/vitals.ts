import type { Box } from "./ratings";

export interface TrackCounts {
  superficial: number;
  aggravated: number;
}

export function healthMax(stamina: number): number {
  return stamina + 3;
}

export function willpowerMax(composure: number, resolve: number): number {
  return composure + resolve;
}

function count(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function countsFromTrack(track: Box[]): TrackCounts {
  let superficial = 0;
  let aggravated = 0;
  for (const b of track) {
    if (b === "superficial") superficial++;
    else if (b === "aggravated") aggravated++;
  }
  return { superficial, aggravated };
}

/** Aggravated first, then superficial, then empty; clamped to `length` (aggravated wins). */
export function trackFromCounts(length: number, counts: TrackCounts): Box[] {
  const len = count(length);
  const agg = Math.min(len, count(counts.aggravated));
  const sup = Math.min(len - agg, count(counts.superficial));
  return Array.from({ length: len }, (_, i): Box => (i < agg ? "aggravated" : i < agg + sup ? "superficial" : ""));
}

/** Ruling R12: a damage track is always aggravated-first, then superficial, then empty. */
export function normaliseTrack(track: Box[]): Box[] {
  return trackFromCounts(track.length, countsFromTrack(track));
}

/**
 * Normalises, then pads with empty boxes or truncates from the end, so shrinking drops
 * empty boxes first, then superficial, then aggravated. Output is normalised.
 */
export function resizeTrack(track: Box[], length: number): Box[] {
  const n = normaliseTrack(track);
  return Array.from({ length: count(length) }, (_, i) => n[i] ?? "");
}
