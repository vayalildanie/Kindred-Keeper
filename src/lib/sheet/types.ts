/** Shapes for a KindredKeeper YAML character after reading (see docs/CHARACTER-FORMAT.md). */
import type { Document } from "yaml";
import type { SavedReceipt } from "./receipts";

export type WarningCode =
  | "bad-number"
  | "out-of-range"
  | "unknown-clan"
  | "unknown-attribute"
  | "unknown-skill"
  | "out-of-clan"
  | "power-level-high"
  | "too-many-powers"
  | "misplaced-list"
  | "rite-level-high"
  | "over-budget-advantages"
  | "over-budget-flaws"
  | "thin-blood-mismatch"
  | "specialty-no-dots"
  | "too-many-convictions"
  | "max-differs"
  | "xp-overspent"
  | "predator-thin-blood"
  | "bad-id"
  | "not-a-section"
  | "bad-receipt";

export type Path = (string | number)[];

export interface Warning {
  code: WarningCode;
  path: Path;
  /** 1-based line in the file, or null when the value is absent from the file. */
  line: number | null;
  message: string;
}

export type ClanKind = "clan" | "caitiff" | "thin-blood" | "custom";

export interface Clan {
  label: string;
  /** Canonical key (`banu_haqim`), or null for a custom clan. */
  key: string | null;
  kind: ClanKind;
}

export interface Power {
  name: string;
  level: number | null;
  pool: string | null;
  rouse: number | null;
  requires: string | null;
  note: string | null;
}

/** A ritual (Blood Sorcery), ceremony (Oblivion) or formula (Thin-blood Alchemy): a name, and a level when given. */
export interface Rite {
  name: string;
  level: number | null;
  note: string | null;
}

export interface Discipline {
  key: string;
  label: string;
  dots: number;
  outOfClan: boolean;
  powers: Power[];
  rituals: Rite[];
  ceremonies: Rite[];
  formulae: Rite[];
  method: string | null;
}

export type AdvantageSource = "predator" | "clan_curse" | "thin_blood" | "play";

export interface Advantage {
  name: string;
  dots: number;
  from: AdvantageSource | null;
  note: string | null;
}

export interface Conviction {
  conviction: string;
  touchstone: string | null;
}

export interface Track {
  max: number;
  superficial: number;
  aggravated: number;
  /** What the formula gives (Stamina + 3, or Composure + Resolve). */
  formula: number;
}

export interface Tracking {
  hunger: number;
  health: Track;
  willpower: Track;
  humanity: { rating: number; stains: number };
  experience: { earned: number; spent: number };
  id: string | null;
}

export interface Budget {
  used: number;
  limit: number;
}

export interface Sheet {
  name: string;
  clan: Clan;
  predatorType: string | null;
  generation: number | null;
  bloodPotency: number;
  sire: string | null;
  concept: string | null;
  ambition: string | null;
  desire: string | null;
  notes: string | null;
  attributes: Record<string, number>;
  skills: Record<string, number>;
  specialties: Record<string, string[]>;
  disciplines: Discipline[];
  merits: Advantage[];
  backgrounds: Advantage[];
  loresheets: Advantage[];
  flaws: Advantage[];
  convictions: Conviction[];
  tracking: Tracking;
  extras: { key: string; value: unknown }[];
  budgets: { advantages: Budget; flaws: Budget };
  /** The character's receipts (format 1.05), newest last. */
  receipts: SavedReceipt[];
}

export type ReadResult =
  | { ok: true; sheet: Sheet; warnings: Warning[]; doc: Document }
  | { ok: false; error: { message: string; line: number | null } };
