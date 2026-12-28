/**
 * Single-source-of-truth attribute and skill alias tables, dice-pool trait resolution,
 * live skill auto-expansion, and Tab completion inside parenthesized pools (v1.07).
 */
import { ATTRIBUTES, DISCIPLINES, SKILLS, canonicalKey } from "@/lib/sheet/names";
import type { Discipline, Sheet } from "@/lib/sheet/types";

export interface TraitAliasEntry {
  key: string;
  label: string;
  alias: string;
  minPrefix: number;
}

export interface ResolvedTrait {
  key: string;
  label: string;
  dots: number;
  kind: "attribute" | "skill" | "discipline";
}

const COLLISION_SKILLS = new Set(["intimidation", "performance", "persuasion", "streetwise"]);

const title = (key: string): string =>
  key
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

export const ATTRIBUTE_ALIASES: readonly TraitAliasEntry[] = ATTRIBUTES.map((key) => ({
  key,
  label: title(key),
  alias: key.slice(0, 3),
  minPrefix: 3,
}));

export const SKILL_ALIASES: readonly TraitAliasEntry[] = SKILLS.map((key) => {
  const minPrefix = COLLISION_SKILLS.has(key) ? 4 : 3;
  return {
    key,
    label: title(key),
    alias: key.slice(0, minPrefix),
    minPrefix,
  };
});

/**
 * Resolves a single trait token inside a parenthesized dice pool against `sheet`.
 * - Attributes resolve by exact full name or exact 3-letter alias (`str`..`res`).
 * - Skills resolve by exact full name or unambiguous prefix of length >= `minPrefix`.
 * - Disciplines resolve ONLY by exact canonical name (never by prefix).
 */
export function resolvePoolTrait(
  word: string,
  sheet: Sheet,
): { ok: true; trait: ResolvedTrait } | { ok: false; message: string } {
  const trimmed = word.trim();
  const w = canonicalKey(trimmed);
  if (!w) return { ok: false, message: `I don't know "${trimmed}"` };

  const exactAttr = ATTRIBUTE_ALIASES.find((a) => a.key === w);
  if (exactAttr) {
    return {
      ok: true,
      trait: {
        key: exactAttr.key,
        label: exactAttr.label,
        dots: sheet.attributes[exactAttr.key] ?? 0,
        kind: "attribute",
      },
    };
  }

  const exactSkill = SKILL_ALIASES.find((s) => s.key === w);
  if (exactSkill) {
    return {
      ok: true,
      trait: {
        key: exactSkill.key,
        label: exactSkill.label,
        dots: sheet.skills[exactSkill.key] ?? 0,
        kind: "skill",
      },
    };
  }

  const sheetDisc = sheet.disciplines.find((d) => d.key === w);
  if (sheetDisc) {
    return {
      ok: true,
      trait: {
        key: sheetDisc.key,
        label: sheetDisc.label,
        dots: sheetDisc.dots,
        kind: "discipline",
      },
    };
  }
  if (DISCIPLINES.includes(w)) {
    const label = w === "thin_blood_alchemy" ? "Thin-blood Alchemy" : title(w);
    return {
      ok: true,
      trait: { key: w, label, dots: 0, kind: "discipline" },
    };
  }

  const aliasAttr = ATTRIBUTE_ALIASES.find((a) => a.alias === w);
  if (aliasAttr) {
    return {
      ok: true,
      trait: {
        key: aliasAttr.key,
        label: aliasAttr.label,
        dots: sheet.attributes[aliasAttr.key] ?? 0,
        kind: "attribute",
      },
    };
  }

  const skillHits = SKILL_ALIASES.filter((s) => w.length >= s.minPrefix && s.key.startsWith(w));
  if (skillHits.length === 1) {
    const hit = skillHits[0];
    return {
      ok: true,
      trait: {
        key: hit.key,
        label: hit.label,
        dots: sheet.skills[hit.key] ?? 0,
        kind: "skill",
      },
    };
  }

  if (w === "per") {
    return { ok: false, message: '"per" could be performance or persuasion' };
  }

  return { ok: false, message: `I don't know "${trimmed}"` };
}

/**
 * Auto-expands a skill prefix inside `(...)` when followed by `,`, `)`, or `" "`.
 * Leaves 3-letter attributes, already-complete skills, and Disciplines untouched,
 * and avoids expanding `"animal"` on Space so manual `"animal ken"` never doubles `"ken"`.
 */
export function expandSkillToken(raw: string, trigger: "," | ")" | " "): string | null {
  const w = canonicalKey(raw);
  if (!w) return null;
  if (ATTRIBUTE_ALIASES.some((a) => a.alias === w || a.key === w)) return null;

  const hits = SKILL_ALIASES.filter((s) => w.length >= s.minPrefix && s.key.startsWith(w));
  if (hits.length !== 1) return null;
  const hit = hits[0];
  if (w === hit.key) return null;
  if (trigger === " " && hit.key.includes("_") && w === hit.key.split("_")[0]) return null;
  return hit.key.replace(/_/g, " ");
}

/**
 * Tab-completes a trait token inside `(...)` for attributes (exact 3-letter alias or
 * unique prefix >= 2 chars) and skills (unique prefix >= `minPrefix`). Never completes Disciplines.
 */
export function completePoolToken(raw: string): string | null {
  const w = canonicalKey(raw);
  if (!w || w.length < 2) return null;
  if (ATTRIBUTE_ALIASES.some((a) => a.key === w) || SKILL_ALIASES.some((s) => s.key === w)) {
    return null;
  }

  const exactAttrAlias = ATTRIBUTE_ALIASES.find((a) => a.alias === w);
  if (exactAttrAlias) return exactAttrAlias.key;

  const skillHits = SKILL_ALIASES.filter((s) => w.length >= s.minPrefix && s.key.startsWith(w));
  if (skillHits.length === 1) {
    return skillHits[0].key.replace(/_/g, " ");
  }

  const attrHits = ATTRIBUTE_ALIASES.filter((a) => a.key.startsWith(w));
  if (attrHits.length === 1 && !SKILL_ALIASES.some((s) => s.key.startsWith(w))) {
    return attrHits[0].key;
  }

  return null;
}

/** What a tap on a Discipline's name writes in the roll line (1.14); null when the line would read something else. */
export function disciplineRollName(d: Discipline, sheet: Sheet): string | null {
  if (/[,()+;]/.test(d.label)) return null;
  const name = d.label.toLowerCase();
  const read = resolvePoolTrait(name, sheet);
  return read.ok && read.trait.kind === "discipline" && read.trait.key === d.key ? name : null;
}
