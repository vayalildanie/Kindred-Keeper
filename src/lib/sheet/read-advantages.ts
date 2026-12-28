/** Merits, backgrounds, loresheets, flaws and convictions. */
import { isMap, isSeq } from "yaml";
import { ADVANTAGE_DOTS_MAX } from "./limits";
import { dotValue } from "./numbers";
import type { Advantage, AdvantageSource, Conviction, Sheet } from "./types";
import { findPair, keyText, pairs, textOf, type Warn } from "./yaml-nodes";

export type AdvantageSection = "merits" | "backgrounds" | "loresheets" | "flaws";

const SOURCES: readonly AdvantageSource[] = ["predator", "clan_curse", "thin_blood", "play"];

export function readAdvantages(node: unknown, section: AdvantageSection, warn: Warn): Advantage[] {
  return pairs(node).map((p) => {
    const name = keyText(p).trim();
    if (!isMap(p.value)) return { name, dots: dotValue(p.value, 0, 1, ADVANTAGE_DOTS_MAX, [section, name], warn), from: null, note: null };
    const v = (k: string) => findPair(p.value, k)?.value;
    const from = textOf(v("from"))?.toLowerCase().replace(/[\s-]+/g, "_") ?? null;
    return {
      name,
      dots: dotValue(v("dots"), 0, 1, ADVANTAGE_DOTS_MAX, [section, name, "dots"], warn),
      from: SOURCES.includes(from as AdvantageSource) ? (from as AdvantageSource) : null,
      note: textOf(v("note")),
    };
  });
}

/** A note when a thin-blood's merits and flaws of their own don't match in number. */
export function checkThinBlood(sheet: Pick<Sheet, "merits" | "flaws">, warn: Warn): void {
  const count = (list: Advantage[]) => list.filter((a) => a.from === "thin_blood").length;
  const merits = count(sheet.merits);
  const flaws = count(sheet.flaws);
  if (merits !== flaws) {
    warn("thin-blood-mismatch", ["merits"], null, `${merits} thin-blood merits but ${flaws} thin-blood flaws; they usually match`);
  }
}

export function readConvictions(node: unknown, warn: Warn): Conviction[] {
  const items = isSeq(node) ? node.items : node === undefined || node === null ? [] : [node];
  const out: Conviction[] = [];
  for (const item of items) {
    if (isMap(item)) {
      const conviction = textOf(findPair(item, "conviction")?.value);
      if (conviction !== null) out.push({ conviction, touchstone: textOf(findPair(item, "touchstone")?.value) });
    } else {
      const conviction = textOf(item);
      if (conviction !== null) out.push({ conviction, touchstone: null });
    }
  }
  if (out.length > 3) warn("too-many-convictions", ["convictions"], node, `${out.length} convictions; characters usually have 1-3`);
  return out;
}
