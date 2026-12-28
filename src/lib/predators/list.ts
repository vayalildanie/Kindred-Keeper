import { parse } from "yaml";
import { PREDATOR_TYPES_YAML } from "./data";

export interface HuntingRoll {
  pool: string;
  use: string;
}

export interface PredatorType {
  name: string;
  description: string;
  hunting_rolls: HuntingRoll[];
  hunting_note?: string;
  specialties: string[];
  disciplines: string[];
  advantages: string[];
  flaws: string[];
  /** 1 gains a point of Humanity, -1 loses one; absent when it doesn't change. */
  humanity?: number;
  other?: string[];
  notes?: string[];
}

const parsed = parse(PREDATOR_TYPES_YAML) as { predator_types?: PredatorType[] };

export const PREDATOR_TYPES: readonly PredatorType[] = parsed.predator_types ?? [];

/** Matches a listed predator type ignoring case and outer whitespace only. */
export function findPredatorType(name: string | null): PredatorType | null {
  if (name === null) return null;
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  return PREDATOR_TYPES.find((p) => p.name.toLowerCase() === normalized) ?? null;
}
