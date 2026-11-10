import type { ClanKey } from "@/lib/clans";
import type { Box } from "@/lib/rules/ratings";
import { healthMax, willpowerMax } from "@/lib/rules/vitals";

export const ATTRIBUTES = {
  Physical: ["Strength", "Dexterity", "Stamina"],
  Social: ["Charisma", "Manipulation", "Composure"],
  Mental: ["Intelligence", "Wits", "Resolve"],
} as const;

export const SKILLS = {
  Physical: ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival"],
  Social: [
    "Animal Ken",
    "Etiquette",
    "Insight",
    "Intimidation",
    "Leadership",
    "Performance",
    "Persuasion",
    "Streetwise",
    "Subterfuge",
  ],
  Mental: ["Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"],
} as const;

export type AttributeName = (typeof ATTRIBUTES)[keyof typeof ATTRIBUTES][number];
export type SkillName = (typeof SKILLS)[keyof typeof SKILLS][number];

/** Temporary shape, replaced by the 1.0.2 document in WP7. */
export interface DraftCharacter {
  name: string;
  clan: ClanKey | null;
  attributes: Record<AttributeName, number>;
  skills: Record<SkillName, { value: number; specialty: string }>;
  health: Box[];
  willpower: Box[];
  hunger: number;
  humanity: number;
  locked: boolean;
}

export function blankCharacter(): DraftCharacter {
  const attributes = {} as Record<AttributeName, number>;
  for (const group of Object.values(ATTRIBUTES)) for (const n of group) attributes[n] = 1;
  const skills = {} as Record<SkillName, { value: number; specialty: string }>;
  for (const group of Object.values(SKILLS)) for (const n of group) skills[n] = { value: 0, specialty: "" };
  return {
    name: "",
    clan: null,
    attributes,
    skills,
    health: Array.from({ length: healthMax(1) }, (): Box => ""),
    willpower: Array.from({ length: willpowerMax(1, 1) }, (): Box => ""),
    hunger: 1,
    humanity: 7,
    locked: false,
  };
}
