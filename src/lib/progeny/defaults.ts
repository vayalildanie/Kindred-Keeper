/** Stable trait IDs and presentation defaults, mirrored from `kindred_progeny/defaults.py`. */
import { pySplit, pyStrip } from "./python";

export const ATTRIBUTES: readonly string[] = [
  "strength",
  "dexterity",
  "stamina",
  "charisma",
  "manipulation",
  "composure",
  "intelligence",
  "wits",
  "resolve",
];

export const SKILLS: readonly string[] = [
  "athletics",
  "brawl",
  "craft",
  "drive",
  "firearms",
  "larceny",
  "melee",
  "stealth",
  "survival",
  "animal ken",
  "etiquette",
  "insight",
  "intimidation",
  "leadership",
  "performance",
  "persuasion",
  "streetwise",
  "subterfuge",
  "academics",
  "awareness",
  "finance",
  "investigation",
  "medicine",
  "occult",
  "politics",
  "science",
  "technology",
];

export const CLANS: readonly string[] = [
  "banu-haqim",
  "brujah",
  "caitiff",
  "gangrel",
  "hecata",
  "lasombra",
  "malkavian",
  "ministry",
  "nosferatu",
  "ravnos",
  "salubri",
  "thin-blood",
  "toreador",
  "tremere",
  "tzimisce",
  "ventrue",
];

export const THEMES: ReadonlySet<string> = new Set([
  "noir",
  "gothic",
  ...CLANS.map((clan) => `clan-${clan}`),
]);

/** Python `clan_key`: "Clan Banu Haqim" -> "banu-haqim". */
export function clanKey(clan: string): string {
  let key = pyStrip(clan).toLowerCase();
  if (key.startsWith("clan ")) key = key.slice("clan ".length);
  if (key.startsWith("the ")) key = key.slice("the ".length);
  key = pySplit(key.replaceAll("_", " ")).join("-");
  return key === "thin-bloods" || key === "thinblood" ? "thin-blood" : key;
}
