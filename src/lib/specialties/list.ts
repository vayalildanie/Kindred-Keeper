/** The specialties Core suggests for each Skill (1.13): the owner's list in docs/skill-specialties.yaml, bundled. */
import { isScalar, isSeq, parseDocument } from "yaml";
import { SKILLS } from "@/lib/sheet/names";
import { keyText, pairs } from "@/lib/sheet/yaml-nodes";
import { SPECIALTIES_YAML } from "./data";

export interface Suggestion {
  label: string;
  /** What goes in the text box when the player has to finish the entry ("History: "); null when it's added as it stands. */
  finish: string | null;
}

const fold = (s: string) => s.trim().toLowerCase();

/** Skill → suggestions. Blank lines and blank Skills give none; a mistake in the list throws, naming the Skill. */
export function readSuggestions(yaml: string): Record<string, string[]> {
  const doc = parseDocument(yaml, { version: "1.2", uniqueKeys: true });
  if (doc.errors.length > 0) throw new Error(doc.errors[0].message);
  const out: Record<string, string[]> = {};
  for (const p of pairs(doc.contents)) {
    const skill = keyText(p);
    if (!SKILLS.includes(skill)) throw new Error(`"${skill}" isn't a skill`);
    const names: string[] = [];
    if (isSeq(p.value)) {
      for (const item of p.value.items) {
        if (!isScalar(item)) throw new Error(`${skill}: put quotes around a line that has ": " in it`);
        // A number is kept as it was written ("1920").
        const name = item.value === null ? "" : typeof item.value === "string" ? item.value.trim() : (item.source ?? String(item.value));
        if (name && !names.some((n) => fold(n) === fold(name))) names.push(name);
      }
    } else if (p.value && !(isScalar(p.value) && p.value.value === null)) {
      throw new Error(`${skill}: start each line with "- " and a space`);
    }
    out[skill] = names;
  }
  return out;
}

const ALL = readSuggestions(SPECIALTIES_YAML);

/** What's left to suggest for a Skill, without the specialties the sheet has. `listed` is false when the list has none for it. */
export function suggestionsFor(skill: string, owned: readonly string[]): { left: Suggestion[]; listed: boolean } {
  const all = ALL[skill] ?? [];
  const has = new Set(owned.map(fold));
  const left = all
    .filter((label) => !has.has(fold(label)))
    .map((label) => {
      const m = /^(.*?)\s*\(specific\b.*\)$/i.exec(label);
      return { label, finish: m ? `${m[1]}: ` : null };
    });
  return { left, listed: all.length > 0 };
}
