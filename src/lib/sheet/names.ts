/** Canonical names for the YAML character format: traits, disciplines and clans. */
import rules from "./data/rules.json";
import type { Clan } from "./types";

export const RULES = rules;

export const ATTRIBUTES: readonly string[] = [
  "strength", "dexterity", "stamina",
  "charisma", "manipulation", "composure",
  "intelligence", "wits", "resolve",
];

/** Physical, then social, then mental. */
export const SKILLS: readonly string[] = [
  "athletics", "brawl", "craft", "drive", "firearms", "larceny", "melee", "stealth", "survival",
  "animal_ken", "etiquette", "insight", "intimidation", "leadership", "performance", "persuasion", "streetwise", "subterfuge",
  "academics", "awareness", "finance", "investigation", "medicine", "occult", "politics", "science", "technology",
];

export const DISCIPLINES: readonly string[] = [
  "animalism", "auspex", "blood_sorcery", "celerity", "dominate", "fortitude",
  "obfuscate", "oblivion", "potence", "presence", "protean", "thin_blood_alchemy",
];

/** Folds case, and treats runs of spaces, hyphens and underscores as one underscore. */
export function canonicalKey(s: string): string {
  return s.trim().toLowerCase().replace(/[\s_-]+/g, "_");
}

const CLAN_LABELS: Record<string, string> = {
  banu_haqim: "Banu Haqim", brujah: "Brujah", gangrel: "Gangrel", hecata: "Hecata",
  lasombra: "Lasombra", malkavian: "Malkavian", ministry: "The Ministry", nosferatu: "Nosferatu",
  ravnos: "Ravnos", salubri: "Salubri", toreador: "Toreador", tremere: "Tremere",
  tzimisce: "Tzimisce", ventrue: "Ventrue", caitiff: "Caitiff", thin_blood: "Thin-blood",
};

/** The 16 clans the app knows, as [key, label], in display order. */
export const CLANS: readonly (readonly [string, string])[] = Object.entries(CLAN_LABELS);

const CLAN_ALIASES: Record<string, string> = {
  the_ministry: "ministry",
  followers_of_set: "ministry",
  thinblood: "thin_blood",
};

/** A key as a label: "animal_ken" → "Animal Ken". */
export const keyWords = (key: string) => key.split("_").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");

export function resolveClan(s: string): Clan {
  const k = canonicalKey(s);
  const key = CLAN_ALIASES[k] ?? k;
  const label = CLAN_LABELS[key];
  if (!label) return { label: s.trim(), key: null, kind: "custom" };
  const kind = key === "caitiff" ? "caitiff" : key === "thin_blood" ? "thin-blood" : "clan";
  return { label, key, kind };
}

export function inClanDisciplines(clan: Clan): readonly string[] {
  if (clan.key === null) return [];
  return (RULES.inClan as Record<string, string[]>)[clan.key] ?? [];
}
