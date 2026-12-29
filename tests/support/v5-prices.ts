/**
 * What experience buys, typed from the V5 table on Advance. It shares no code with the app on purpose: never import
 * from src/lib/rules here.
 */
import type { Advantage, Rite, Sheet } from "@/lib/sheet/types";

/** What it costs to go from nothing to each level; a raise costs the difference. */
const TO_LEVEL = {
  attribute: [0, 5, 15, 30, 50, 75],
  skill: [0, 3, 9, 18, 30, 45],
  clanDiscipline: [0, 5, 15, 30, 50, 75],
  caitiffDiscipline: [0, 6, 18, 36, 60, 90],
  otherDiscipline: [0, 7, 21, 42, 70, 105],
  bloodPotency: [0, 10, 30, 60, 100, 150, 210, 280, 360, 450, 550],
};

export const CLAN_DISCIPLINES: Record<string, readonly string[]> = {
  "Banu Haqim": ["blood_sorcery", "celerity", "obfuscate"],
  Brujah: ["celerity", "potence", "presence"],
  Gangrel: ["animalism", "fortitude", "protean"],
  Hecata: ["auspex", "fortitude", "oblivion"],
  Lasombra: ["dominate", "oblivion", "potence"],
  Malkavian: ["auspex", "dominate", "obfuscate"],
  Nosferatu: ["animalism", "obfuscate", "potence"],
  Ravnos: ["animalism", "obfuscate", "presence"],
  Salubri: ["auspex", "dominate", "fortitude"],
  "The Ministry": ["obfuscate", "presence", "protean"],
  Toreador: ["auspex", "celerity", "presence"],
  Tremere: ["auspex", "blood_sorcery", "dominate"],
  Tzimisce: ["animalism", "dominate", "protean"],
  Ventrue: ["dominate", "fortitude", "presence"],
  "Thin-blood": ["thin_blood_alchemy"],
};
const FREE_FIRST_SPECIALTY = ["academics", "craft", "performance", "science"];
const RITES = { blood_sorcery: "rituals", oblivion: "ceremonies", thin_blood_alchemy: "formulae" } as const;
const EACH = 3;

const same = (name: string) => name.trim().toLowerCase();
const raised = (table: number[], from: number, to: number) => (to > from ? table[to] - table[from] : 0);

function disciplineTable(clan: string, key: string) {
  if (clan === "Caitiff") return TO_LEVEL.caitiffDiscipline;
  return CLAN_DISCIPLINES[clan]?.includes(key) ? TO_LEVEL.clanDiscipline : TO_LEVEL.otherDiscipline;
}

const total = (lists: Advantage[][]) => {
  const dots: Record<string, number> = {};
  for (const a of lists.flat()) dots[same(a.name)] = (dots[same(a.name)] ?? 0) + a.dots;
  return dots;
};

/** The experience it takes to turn `start` into `now`. Flaws, powers and lowering cost nothing. */
export function price(start: Sheet, now: Sheet): number {
  let xp = 0;
  for (const key of Object.keys(now.attributes)) xp += raised(TO_LEVEL.attribute, start.attributes[key], now.attributes[key]);
  for (const key of Object.keys(now.skills)) xp += raised(TO_LEVEL.skill, start.skills[key], now.skills[key]);
  xp += raised(TO_LEVEL.bloodPotency, start.bloodPotency, now.bloodPotency);

  for (const [skill, names] of Object.entries(now.specialties)) {
    const had = (start.specialties[skill] ?? []).map(same);
    let bought = names.filter((n) => !had.includes(same(n))).length;
    if (bought > 0 && had.length === 0 && FREE_FIRST_SPECIALTY.includes(skill) && now.skills[skill] > 0) bought--;
    xp += EACH * bought;
  }

  for (const d of now.disciplines) {
    const was = start.disciplines.find((x) => x.key === d.key);
    const from = was?.dots ?? 0;
    xp += raised(disciplineTable(now.clan.label, d.key), from, d.dots);
    for (const list of ["rituals", "ceremonies", "formulae"] as const) {
      const had = (was?.[list] ?? []).map((r: Rite) => same(r.name));
      const levels = d[list].filter((r) => !had.includes(same(r.name))).map((r) => r.level ?? 0);
      levels.sort((a, b) => b - a);
      const free = RITES[d.key as keyof typeof RITES] === list ? Math.max(0, d.dots - from) : 0;
      for (const level of levels.slice(free)) xp += EACH * level;
    }
  }

  const before = total([start.merits, start.backgrounds, start.loresheets]);
  for (const [name, dots] of Object.entries(total([now.merits, now.backgrounds, now.loresheets]))) xp += EACH * Math.max(0, dots - (before[name] ?? 0));
  return xp;
}
