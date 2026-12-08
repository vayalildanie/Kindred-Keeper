/**
 * 1.05 part B: what this editing stretch or spending session added to a Discipline's lists, read from the open
 * receipt, and which picks go with a lowered dot.
 */
import { LIST_FOR } from "@/lib/powers/list";
import { readLists, type Entry, type ListName } from "@/lib/sheet/disciplines-section";
import type { ActiveSheet } from "./use-active-sheet";

/** Entries in the list now that weren't there when the open receipt began (none without an open receipt). */
export function sessionPicks(active: ActiveSheet, key: string, list: ListName): Entry[] {
  const last = active.sheet.receipts[active.sheet.receipts.length - 1];
  if (!last?.open) return [];
  const change = last.changes?.[`disciplines.${key}.${list}`];
  if (!change) return [];
  const before = Array.isArray(change[0]) ? change[0] : [];
  const had = new Set(before.map((e) => e.name));
  return (readLists(active.text)[`${key}.${list}`] ?? []).filter((e) => !had.has(e.name));
}

/** The newest-added of the highest-level picks (the list is ordered by level, then as added). */
function newestHighest(picks: Entry[]): string[] {
  if (picks.length === 0) return [];
  const level = (e: Entry) => (typeof e.level === "number" ? e.level : 0);
  const top = Math.max(...picks.map(level));
  return [picks.filter((e) => level(e) === top).at(-1)!.name];
}

/**
 * What to take with a lowered dot of `key`: this session's newest highest-level power, and rite for Blood Sorcery,
 * Oblivion and Thin-blood Alchemy. Null when this session added neither (the page then asks).
 */
export function dropWithDot(active: ActiveSheet, key: string): { powers: string[]; rites: string[] } | null {
  const powers = newestHighest(sessionPicks(active, key, "powers"));
  const list = LIST_FOR[key];
  const rites = list ? newestHighest(sessionPicks(active, key, list)) : [];
  return powers.length || rites.length ? { powers, rites } : null;
}
