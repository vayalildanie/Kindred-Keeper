/** Reading dot ratings and other whole numbers from YAML nodes. */
import { isScalar } from "yaml";
import type { Path } from "./types";
import type { Warn } from "./yaml-nodes";

type Parsed = { kind: "blank" } | { kind: "bad" } | { kind: "ok"; n: number };

function parse(node: unknown): Parsed {
  if (node === null || node === undefined) return { kind: "blank" };
  if (!isScalar(node)) return { kind: "bad" };
  const v = node.value;
  if (v === null || v === undefined || (typeof v === "string" && v.trim() === "")) return { kind: "blank" };
  if (typeof v === "number" && Number.isInteger(v)) return { kind: "ok", n: v };
  if (typeof v === "string" && /^\s*-?\d+\s*$/.test(v)) return { kind: "ok", n: Number(v) };
  return { kind: "bad" };
}

/**
 * A whole number in [min, max]. Blank gives `fallback` silently; anything that is
 * not a whole number gives `fallback` with "bad-number"; out of range is clamped
 * with "out-of-range". The file text is never changed.
 */
export function dotValue(node: unknown, fallback: number, min: number, max: number, path: Path, warn: Warn): number {
  const p = parse(node);
  if (p.kind === "blank") return fallback;
  if (p.kind === "bad") {
    warn("bad-number", path, node, `${path.join(".")} should be a whole number; using ${fallback}`);
    return fallback;
  }
  if (p.n < min || p.n > max) {
    const n = Math.min(max, Math.max(min, p.n));
    warn("out-of-range", path, node, `${path.join(".")} should be ${min}-${max}; using ${n}`);
    return n;
  }
  return p.n;
}

/** Like dotValue, but blank or bad gives null (for optional numbers such as generation). */
export function optionalInt(node: unknown, min: number, max: number, path: Path, warn: Warn): number | null {
  const p = parse(node);
  if (p.kind === "blank") return null;
  if (p.kind === "bad") {
    warn("bad-number", path, node, `${path.join(".")} should be a whole number; ignored`);
    return null;
  }
  return dotValue(node, p.n, min, max, path, warn);
}
