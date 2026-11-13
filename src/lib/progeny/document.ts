/** Pure document data layer. Never mutates its input; Python's rules are the authority. */
import { countsFromTrack, trackFromCounts } from "@/lib/rules/vitals";
import type { Box } from "@/lib/rules/ratings";
import { normalizeDocument } from "./normalize";
import type { ProgenyDocument } from "./types.generated";
import { CURRENT_VERSION } from "./version";

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

export function blankDocument(): ProgenyDocument {
  return normalizeDocument({ version: CURRENT_VERSION }).document;
}

/** Capacity helpers expect a normalized document. */
export function healthCapacity(doc: ProgenyDocument): number {
  return doc.maxHealth ?? (doc.attributes?.stamina ?? 0) + 3;
}

export function willpowerCapacity(doc: ProgenyDocument): number {
  return doc.willpower ?? (doc.attributes?.composure ?? 0) + (doc.attributes?.resolve ?? 0);
}

export function xpAvailable(doc: ProgenyDocument): number {
  return (doc.advance?.xpTotal ?? 0) - (doc.advance?.xpSpent ?? 0);
}

export function disciplineRating(doc: ProgenyDocument, id: string): number {
  const levels = doc.disciplineLevels;
  return levels !== undefined && Object.hasOwn(levels, id) ? (levels[id] ?? 0) : 0;
}

export function specialtiesFor(doc: ProgenyDocument, skillId: string): string[] {
  return (doc.skillSpecialties ?? []).filter((s) => s.skill === skillId).map((s) => s.name);
}

export function healthTrack(doc: ProgenyDocument): Box[] {
  return trackFromCounts(healthCapacity(doc), {
    superficial: doc.ephemeral?.superficialDamage ?? 0,
    aggravated: doc.ephemeral?.aggravatedDamage ?? 0,
  });
}

export function willpowerTrack(doc: ProgenyDocument): Box[] {
  return trackFromCounts(willpowerCapacity(doc), {
    superficial: doc.ephemeral?.superficialWillpowerDamage ?? 0,
    aggravated: doc.ephemeral?.aggravatedWillpowerDamage ?? 0,
  });
}

export function withHealthTrack(doc: ProgenyDocument, boxes: Box[]): ProgenyDocument {
  const { superficial, aggravated } = countsFromTrack(boxes);
  return { ...doc, ephemeral: { ...doc.ephemeral, superficialDamage: superficial, aggravatedDamage: aggravated } };
}

export function withWillpowerTrack(doc: ProgenyDocument, boxes: Box[]): ProgenyDocument {
  const { superficial, aggravated } = countsFromTrack(boxes);
  return {
    ...doc,
    ephemeral: { ...doc.ephemeral, superficialWillpowerDamage: superficial, aggravatedWillpowerDamage: aggravated },
  };
}

function segments(path: string): string[] {
  return path.split(".");
}

function child(node: unknown, key: string): unknown {
  if (node === null || typeof node !== "object" || !Object.hasOwn(node, key)) return undefined;
  return (node as Record<string, unknown>)[key];
}

/** Dotted path with numeric array indices, e.g. `merits.0.name`. Missing -> undefined. */
export function getAt(doc: ProgenyDocument, path: string): unknown {
  let node: unknown = doc;
  for (const key of segments(path)) {
    node = child(node, key);
    if (node === undefined) return undefined;
  }
  return node;
}

function assign(node: unknown, keys: string[], value: unknown): unknown {
  const [key, ...rest] = keys;
  if (key === undefined) return value;
  const next = assign(child(node, key), rest, value);
  if (Array.isArray(node)) {
    if (!/^\d+$/.test(key) || Number(key) > node.length) {
      throw new Error(`Invalid array index ${JSON.stringify(key)} (length ${node.length})`);
    }
    const copy = node.slice();
    copy[Number(key)] = next;
    return copy;
  }
  const base = node !== null && typeof node === "object" ? (node as Record<string, unknown>) : {};
  const out: Record<string, unknown> = { ...base };
  Object.defineProperty(out, key, { value: next, enumerable: true, writable: true, configurable: true });
  return out;
}

/** Returns a new document; only objects along the path are copied. Missing parents become objects. */
export function setAt(doc: ProgenyDocument, path: string, value: unknown): ProgenyDocument {
  const keys = segments(path);
  for (const key of keys) {
    if (key === "" || FORBIDDEN.has(key)) throw new Error(`Invalid path segment ${JSON.stringify(key)} in ${path}`);
  }
  return assign(doc, keys, value) as ProgenyDocument;
}
