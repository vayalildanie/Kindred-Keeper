/** Small helpers over `yaml` nodes shared by the section readers. */
import { LineCounter, isMap, isNode, isScalar, isSeq } from "yaml";
import type { Pair, YAMLMap } from "yaml";
import { canonicalKey } from "./names";
import type { Path, Warning, WarningCode } from "./types";

/** Records a warning against a node (or null when the value is not in the file). */
export type Warn = (code: WarningCode, path: Path, node: unknown, message: string) => void;

export function makeWarn(lc: LineCounter, warnings: Warning[]): Warn {
  return (code, path, node, message) => warnings.push({ code, path, line: lineOf(lc, node), message });
}

export function lineOf(lc: LineCounter, node: unknown): number | null {
  if (!isNode(node) || !node.range) return null;
  return lc.linePos(node.range[0]).line;
}

/** The pair of a map whose key matches `key` ignoring case and spaces, or undefined. */
export function findPair(map: unknown, key: string): Pair | undefined {
  if (!isMap(map)) return undefined;
  const want = canonicalKey(key);
  return (map as YAMLMap).items.find((p) => canonicalKey(keyText(p)) === want);
}

/** A map's pairs; an empty list when the node is not a map. */
export function pairs(node: unknown): Pair[] {
  return isMap(node) ? (node as YAMLMap).items : [];
}

/** The key of a pair as text, exactly as written. */
export function keyText(p: Pair): string {
  const k = isScalar(p.key) ? p.key.value : p.key;
  return k === null || k === undefined ? "" : String(k);
}

/** A scalar as trimmed text, or null when blank, absent or not a scalar. */
export function textOf(node: unknown): string | null {
  if (!isScalar(node) || node.value === null || node.value === undefined) return null;
  const s = String(node.value).trim();
  return s === "" ? null : s;
}

/** A sequence of scalars as text; a single scalar becomes a one-item list. */
export function textList(node: unknown): string[] {
  if (isSeq(node)) return node.items.map(textOf).filter((s): s is string => s !== null);
  const one = textOf(node);
  return one === null ? [] : [one];
}

/** Plain JS value of a node (for extra sections shown as written). */
export function plain(node: unknown): unknown {
  return isNode(node) ? node.toJSON() : (node ?? null);
}
