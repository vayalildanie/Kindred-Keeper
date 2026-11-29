/** The tracking block: Hunger, Health, Willpower, Humanity and experience. */
import { isMap } from "yaml";
import { dotValue } from "./numbers";
import type { Path, Track, Tracking } from "./types";
import { findPair, type Warn } from "./yaml-nodes";

const ID_PATTERN = /^kk-[0-9a-f]{6}$/;

export function isValidId(s: unknown): s is string {
  return typeof s === "string" && ID_PATTERN.test(s);
}

export function healthFormula(attributes: Record<string, number>): number {
  return attributes.stamina + 3;
}

export function willpowerFormula(attributes: Record<string, number>): number {
  return attributes.composure + attributes.resolve;
}

function readTrack(node: unknown, formula: number, path: Path, label: string, warn: Warn): Track {
  const v = (k: string) => findPair(node, k)?.value;
  const max = dotValue(v("max"), formula, 1, 30, [...path, "max"], warn);
  if (max !== formula && v("max") !== undefined) {
    warn("max-differs", [...path, "max"], v("max"), `${label} max is ${max}; formula says ${formula}`);
  }
  let aggravated = dotValue(v("aggravated"), 0, 0, 30, [...path, "aggravated"], warn);
  let superficial = dotValue(v("superficial"), 0, 0, 30, [...path, "superficial"], warn);
  if (aggravated > max) {
    warn("out-of-range", [...path, "aggravated"], v("aggravated"), `${label} has more damage than boxes; using ${max}`);
    aggravated = max;
  }
  if (superficial > max - aggravated) {
    warn("out-of-range", [...path, "superficial"], v("superficial"), `${label} has more damage than boxes; using ${max - aggravated}`);
    superficial = max - aggravated;
  }
  return { max, superficial, aggravated, formula };
}

export function readTracking(node: unknown, attributes: Record<string, number>, warn: Warn): Tracking {
  const v = (k: string) => findPair(node, k)?.value;
  const sub = (k: string, f: string) => findPair(v(k), f)?.value;

  const rating = dotValue(sub("humanity", "rating"), 7, 0, 10, ["tracking", "humanity", "rating"], warn);
  let stains = dotValue(sub("humanity", "stains"), 0, 0, 10, ["tracking", "humanity", "stains"], warn);
  if (stains > 10 - rating) {
    warn("out-of-range", ["tracking", "humanity", "stains"], sub("humanity", "stains"), `Only ${10 - rating} empty Humanity boxes; using ${10 - rating} stains`);
    stains = 10 - rating;
  }

  const earned = dotValue(sub("experience", "earned"), 0, 0, 9999, ["tracking", "experience", "earned"], warn);
  const spent = dotValue(sub("experience", "spent"), 0, 0, 9999, ["tracking", "experience", "spent"], warn);
  if (spent > earned) warn("xp-overspent", ["tracking", "experience", "spent"], sub("experience", "spent"), `${spent} XP spent but only ${earned} earned`);

  const idNode = v("id");
  const rawId = isMap(idNode) ? undefined : (idNode as { value?: unknown } | undefined)?.value;
  let id: string | null = null;
  if (isValidId(rawId)) id = rawId;
  else if (idNode !== undefined && rawId !== null) warn("bad-id", ["tracking", "id"], idNode, "The id line looks changed; the app will write a new one");

  return {
    hunger: dotValue(v("hunger"), 1, 0, 5, ["tracking", "hunger"], warn),
    health: readTrack(v("health"), healthFormula(attributes), ["tracking", "health"], "Health", warn),
    willpower: readTrack(v("willpower"), willpowerFormula(attributes), ["tracking", "willpower"], "Willpower", warn),
    humanity: { rating, stains },
    experience: { earned, spent },
    id,
  };
}
