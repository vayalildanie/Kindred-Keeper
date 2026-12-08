/**
 * The power list (`data/powers/powers.yaml`, bundled as `data.ts`): every Discipline power, ritual, ceremony and
 * formula the app may offer, with the wiki's facts and text (CC BY-SA 3.0). Read once, on first use. Pure: no React.
 */
import { parse } from "yaml";
import { POWERS_YAML } from "./data";

export type ListKind = "power" | "ritual" | "ceremony" | "formula";

export interface ListEntry {
  name: string;
  level: number;
  /** The Discipline's key, e.g. "thin_blood_alchemy". */
  discipline: string;
  kind: ListKind;
  effect: string | null;
  cost: string | null;
  amalgam: string | null;
  prerequisite: string | null;
  duration: string | null;
  dicePool: string | null;
  opposingPool: string | null;
  notes: string | null;
  source: string[];
  /** False only for entries from books not approved yet (`approved_book: false`): never offered. */
  approved: boolean;
}

/** The list a Discipline keeps its rites in. */
export const LIST_FOR: Record<string, "rituals" | "ceremonies" | "formulae"> = {
  blood_sorcery: "rituals",
  oblivion: "ceremonies",
  thin_blood_alchemy: "formulae",
};

const KIND_OF: Record<string, ListKind> = { powers: "power", rituals: "ritual", ceremonies: "ceremony", formulae: "formula" };

let cache: { list: readonly ListEntry[]; byName: Map<string, ListEntry> } | null = null;

const text = (v: unknown): string | null => (typeof v === "string" ? v : null);

function load() {
  if (cache) return cache;
  const raw = parse(POWERS_YAML) as Record<string, Record<string, Record<string, unknown>[]>>;
  const list: ListEntry[] = [];
  for (const [discipline, types] of Object.entries(raw)) {
    for (const [type, items] of Object.entries(types)) {
      for (const e of items) {
        list.push({
          name: String(e.name),
          level: Number(e.level),
          discipline,
          kind: KIND_OF[type],
          effect: text(e.effect),
          cost: text(e.cost),
          amalgam: text(e.amalgam),
          prerequisite: text(e.prerequisite),
          duration: text(e.duration),
          dicePool: text(e.dice_pool),
          opposingPool: text(e.opposing_pool),
          notes: text(e.notes),
          source: Array.isArray(e.source) ? e.source.map(String) : [],
          approved: e.approved_book !== false,
        });
      }
    }
  }
  cache = { list, byName: new Map(list.map((e) => [e.name, e])) };
  return cache;
}

/** Every entry, in the list's order. */
export function powerList(): readonly ListEntry[] {
  return load().list;
}

/** The entry with exactly this name, or null. */
export function findEntry(name: string): ListEntry | null {
  return load().byName.get(name) ?? null;
}
