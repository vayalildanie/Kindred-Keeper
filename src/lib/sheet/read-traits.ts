/** Identity fields, attributes, skills and specialties. */
import { findPredatorType } from "@/lib/predators/list";
import { missingSpecialty } from "@/lib/predators/offers";
import { THIN_BLOOD_GENERATIONS, bloodPotencyLimits, limitsText, ordinal, specialtyLimit } from "./limits";
import { ATTRIBUTES, SKILLS, canonicalKey, keyWords } from "./names";
import { dotValue, optionalInt } from "./numbers";
import type { Sheet } from "./types";
import { findPair, keyText, pairs, plain, textList, textOf, type Warn } from "./yaml-nodes";

type Traits = Pick<
  Sheet,
  "predatorType" | "generation" | "bloodPotency" | "sire" | "concept" | "ambition" | "desire" | "attributes" | "skills" | "specialties" | "extras"
>;

export function readTraits(root: unknown, sheet: Pick<Sheet, "clan">, warn: Warn): Traits {
  const value = (key: string) => findPair(root, key)?.value;
  const thin = sheet.clan.kind === "thin-blood";
  const extras: Sheet["extras"] = [];

  let predatorType = textOf(value("predator_type"));
  if (thin && predatorType !== null) {
    warn("predator-thin-blood", ["predator_type"], value("predator_type"), "Thin-bloods have no predator type; it is ignored");
    predatorType = null;
  }

  const rated = (section: "attributes" | "skills", names: readonly string[], fallback: number, min: number) => {
    const out: Record<string, number> = Object.fromEntries(names.map((n) => [n, fallback]));
    for (const p of pairs(value(section))) {
      const raw = keyText(p);
      const key = canonicalKey(raw);
      if (names.includes(key)) {
        out[key] = dotValue(p.value, fallback, min, 5, [section, key], warn);
      } else {
        const code = section === "attributes" ? "unknown-attribute" : "unknown-skill";
        warn(code, [section, raw], p.key, `"${raw}" isn't a V5 ${section === "attributes" ? "attribute" : "skill"}; kept as written`);
        extras.push({ key: `${section}.${raw}`, value: plain(p.value) });
      }
    }
    return out;
  };
  const attributes = rated("attributes", ATTRIBUTES, 1, 1);
  const skills = rated("skills", SKILLS, 0, 0);

  const specialties: Record<string, string[]> = {};
  for (const p of pairs(value("specialties"))) {
    const key = canonicalKey(keyText(p));
    const list = textList(p.value);
    if (list.length === 0) continue;
    specialties[key] = list;
    const holds = specialtyLimit(key, skills[key] ?? 0);
    if (holds === 0) warn("specialty-no-dots", ["specialties", key], p.key, `Specialty in ${keyText(p)}, which has no dots`);
    else if (list.length > holds) {
      warn("too-many-specialties", ["specialties", key], p.key, `${keyWords(key)} has ${list.length} specialties but holds ${holds}; kept as written`);
    }
  }
  const missing = missingSpecialty(findPredatorType(predatorType), specialties);
  if (missing !== null) warn("predator-specialty", ["predator_type"], findPair(root, "predator_type")?.key, missing);

  const generation = optionalInt(value("generation"), 4, 16, ["generation"], warn);
  const limits = bloodPotencyLimits({ clan: sheet.clan, generation });
  // One nobody wrote is 1 (thin-blood 0), or the nearest the generation allows.
  const usual = Math.min(limits.max, Math.max(limits.min, 1));
  const bloodPotency = dotValue(value("blood_potency"), usual, 0, 10, ["blood_potency"], warn);
  if (thin && generation !== null && !THIN_BLOOD_GENERATIONS.includes(generation)) {
    warn("thin-blood-generation", ["generation"], value("generation"), `Thin-bloods are 14th to 16th generation; ${generation} is kept as written`);
  }
  if (bloodPotency < limits.min || bloodPotency > limits.max) {
    const message = thin
      ? `Thin-bloods have Blood Potency 0; ${bloodPotency} is kept as written`
      : `Blood Potency ${bloodPotency} is outside what ${ordinal(generation!)} generation allows (${limitsText(limits)}); kept as written`;
    warn("blood-potency-range", ["blood_potency"], value("blood_potency"), message);
  }

  return {
    predatorType,
    generation,
    bloodPotency,
    sire: textOf(value("sire")),
    concept: textOf(value("concept")),
    ambition: textOf(value("ambition")),
    desire: textOf(value("desire")),
    attributes,
    skills,
    specialties,
    extras,
  };
}
