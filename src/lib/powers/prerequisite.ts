/**
 * Reads the power list's `amalgam` ("Animalism 1") and `prerequisite` text ("Animal Messenger and Compel or
 * Mesmerize", "Ashes to Ashes, Binding Fetter", "Tzimisce") into requirements. Pure: no React.
 */
import { DISCIPLINES, canonicalKey, resolveClan } from "@/lib/sheet/names";

export type Requirement =
  | { kind: "name"; name: string }
  | { kind: "clan"; key: string }
  | { kind: "dots"; discipline: string; dots: number };

/** "Animalism 1" → that Discipline at 1 dot or more; null when the text isn't a Discipline and dots. */
export function parseAmalgam(text: string): Requirement | null {
  const m = /^(.*\S)\s+(\d)$/.exec(text.trim());
  if (!m) return null;
  const discipline = canonicalKey(m[1]);
  return DISCIPLINES.includes(discipline) ? { kind: "dots", discipline, dots: Number(m[2]) } : null;
}

function one(part: string): Requirement {
  const amalgam = parseAmalgam(part);
  if (amalgam) return amalgam;
  const clan = resolveClan(part);
  return clan.key !== null ? { kind: "clan", key: clan.key } : { kind: "name", name: part };
}

/** All of the outer list, each met by any one of its inner list: split on "," and " and " first, then " or ". */
export function parsePrerequisite(text: string): Requirement[][] {
  return text
    .split(/,|\s+and\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.split(/\s+or\s+/).map((q) => one(q.trim())));
}
