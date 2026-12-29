// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PREDATOR_TYPES, findPredatorType } from "@/lib/predators/list";
import { missingSpecialty, offersDiscipline } from "@/lib/predators/offers";
import { suggestionsFor } from "@/lib/specialties/list";
import { CLANS, DISCIPLINES, SKILLS, canonicalKey, resolveClan } from "@/lib/sheet/names";

const offers = (type: string, key: string, clan: string) => offersDiscipline(findPredatorType(type), key, resolveClan(clan));

describe("the Disciplines a predator type offers", () => {
  it.each([
    ["Siren", "fortitude", "Tremere", true],
    ["Siren", "presence", "Tremere", true],
    ["Siren", "auspex", "Tremere", false],
    ["Bagger", "obfuscate", "Brujah", true],
    ["Bagger", "oblivion", "Hecata", true],
    ["Bagger", "oblivion", "Brujah", false],
    ["Bagger", "blood_sorcery", "Tremere", true],
    ["Bagger", "blood_sorcery", "Banu Haqim", true],
    ["Bagger", "blood_sorcery", "Ventrue", false],
    ["Bagger", "blood_sorcery", "Velvet Court", false],
  ])("%s, %s for a %s: %s", (type, key, clan, want) => expect(offers(type, key, clan)).toBe(want));

  it("no type offers nothing", () => expect(offersDiscipline(null, "auspex", resolveClan("Brujah"))).toBe(false));
});

describe("the specialty a predator type gives", () => {
  const missing = (type: string, specialties: Record<string, string[]>) => missingSpecialty(findPredatorType(type), specialties);
  it("names the choices", () => {
    expect(missing("Siren", {})).toBe("Siren gives a specialty: Persuasion (Seduction) or Subterfuge (Seduction); neither is on this sheet");
    expect(missing("Scene Queen", {})).toBe(
      "Scene Queen gives a specialty: Etiquette (specific scene), Leadership (specific scene) or Streetwise (specific scene); none is on this sheet",
    );
  });
  it("one is enough, whatever its capitals and outer spaces, in the right skill", () => {
    expect(missing("Siren", { subterfuge: [" seduction "] })).toBeNull();
    expect(missing("Siren", { persuasion: ["Bargaining", "Seduction"] })).toBeNull();
    expect(missing("Siren", { occult: ["Seduction"] })).not.toBeNull();
    expect(missing("Siren", { persuasion: ["Bargaining"] })).not.toBeNull();
  });
  it("spaces and hyphens don't matter, and either side of an \"or\" will do", () => {
    expect(missing("Bagger", { larceny: ["Lockpicking"] })).toBeNull();
    expect(missing("Sandman", { stealth: ["Break in"] })).toBeNull();
    for (const name of ["Ambushes", "traps", "Ambushes or Traps"]) expect(missing("Trapdoor", { stealth: [name] }), name).toBeNull();
    expect(missing("Trapdoor", { stealth: ["or"] })).not.toBeNull();
    expect(missing("Trapdoor", { stealth: ["Hiding"] })).not.toBeNull();
  });
  it('"specific …" takes any specialty in that skill', () => {
    expect(missing("Farmer", { animal_ken: ["Wolves"] })).toBeNull();
    expect(missing("Farmer", { survival: ["Wolves"] })).not.toBeNull();
  });
  // Core's own suggestion for the skill must never leave the note behind.
  it("a suggestion that is the same words counts", () => {
    const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
    let same = 0;
    for (const type of PREDATOR_TYPES) {
      for (const entry of type.specialties) {
        const [, skill, inside] = /^([^()]+) \(([^()]+)\)$/.exec(entry)!;
        for (const { label } of suggestionsFor(canonicalKey(skill), []).left) {
          if (!inside.split(" or ").some((name) => letters(name) === letters(label))) continue;
          same++;
          expect(missingSpecialty(type, { [canonicalKey(skill)]: [label] }), `${type.name}: ${label}`).toBeNull();
        }
      }
    }
    expect(same).toBeGreaterThan(3);
  });
  it("no type gives none", () => expect(missingSpecialty(null, {})).toBeNull());
});

// A slip in docs/predator-types.yaml would quietly turn a rule off.
describe("every listed type can be read", () => {
  it("there are 18", () => expect(PREDATOR_TYPES).toHaveLength(18));
  it.each(PREDATOR_TYPES)("$name", (type) => {
    for (const s of type.specialties) {
      const m = /^([^()]+) \(([^()]+)\)$/.exec(s);
      expect(m, s).not.toBeNull();
      const skill = canonicalKey(m![1]);
      expect(SKILLS, s).toContain(skill);
      expect(missingSpecialty(type, { [skill]: [m![2]] }), s).toBeNull();
    }
    for (const d of type.disciplines) {
      const m = /^([^()]+?)(?: \(([^()]+) only\))?$/.exec(d);
      expect(m, d).not.toBeNull();
      const key = canonicalKey(m![1]);
      expect(DISCIPLINES, d).toContain(key);
      const limited = m![2]?.split(" or ");
      for (const clan of limited ?? []) expect(resolveClan(clan).kind, d).toBe("clan");
      const allowed = CLANS.map(([, label]) => label).filter((label) => offersDiscipline(type, key, resolveClan(label)));
      expect(allowed.sort(), d).toEqual((limited ?? CLANS.map(([, label]) => label)).slice().sort());
    }
  });
});
