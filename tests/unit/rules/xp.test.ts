import { describe, expect, it } from "vitest";
import { TRAIT_COSTS, disciplineRate, priceChanges, totalCost } from "@/lib/rules/xp";
import { disciplinesSection } from "@/lib/sheet/blank";
import { resolveClan } from "@/lib/sheet/names";
import { open } from "../sheet/open";

const sheet = (body = "", clan = "Brujah") => open(body, clan).sheet;

const toreador = resolveClan("Toreador");
const caitiff = resolveClan("Caitiff");
const thinBlood = resolveClan("Thin-blood");
const moonborn = resolveClan("Moonborn");

describe("priceChanges", () => {
  it("attributes and skills sum every new level", () => {
    const before = sheet("attributes:\n  strength: 3\nskills:\n  animal_ken: 0\n");
    const after = sheet("attributes:\n  strength: 5\nskills:\n  animal_ken: 1\n");
    // Strength 3 → 5 = 4×5 + 5×5; Animal Ken 0 → 1 = 3
    expect(priceChanges(before, after)).toEqual([
      { label: "Strength 3 → 5", cost: 45 },
      { label: "Animal Ken 0 → 1", cost: 3 },
    ]);
  });

  it("a Discipline raised 3 → 5 in clan costs 4×5 + 5×5", () => {
    const dom3 = sheet(disciplinesSection({ dominate: "dots: 3" }), "Tzimisce");
    const dom5 = sheet(disciplinesSection({ dominate: "dots: 5" }), "Tzimisce");
    expect(priceChanges(dom3, dom5)).toEqual([{ label: "Dominate 3 → 5", cost: 45 }]);
    expect(totalCost(priceChanges(dom3, dom5))).toBe(45);
  });

  it("an out-of-clan Discipline pays 7 a level, from 0 for a first dot", () => {
    const none = sheet("", "Toreador");
    const one = sheet(disciplinesSection({ dominate: "dots: 1" }), "Toreador");
    expect(priceChanges(none, one)).toEqual([{ label: "Dominate 0 → 1", cost: 7 }]);
  });

  it("Blood Potency 3 → 4 costs 40", () => {
    const bp3 = sheet("blood_potency: 3\n");
    const bp4 = sheet("blood_potency: 4\n");
    expect(priceChanges(bp3, bp4)).toEqual([{ label: "Blood Potency 3 → 4", cost: 40 }]);
  });

  it("a new specialty costs 3; an advantage 3 per dot", () => {
    const noSpec = sheet("skills:\n  occult: 2\n");
    const withSpec = sheet("skills:\n  occult: 2\nspecialties:\n  occult: [Blood Magic]\n");
    expect(priceChanges(noSpec, withSpec)).toEqual([{ label: "Specialty: Occult (Blood Magic)", cost: 3 }]);
    const res3 = sheet("merits:\n  Resources: 3\n");
    const res4 = sheet("merits:\n  Resources: 4\n");
    expect(priceChanges(res3, res4)).toEqual([{ label: "Resources 3 → 4", cost: 3 }]);
  });

  it("a new advantage is priced from 0", () => {
    const none = sheet("");
    const haven = sheet("backgrounds:\n  Haven: 2\n");
    expect(priceChanges(none, haven)).toEqual([{ label: "Haven 0 → 2", cost: 6 }]);
  });

  it("rites: level × 3; no level is listed but not charged", () => {
    const sorcery = (rituals: string) => disciplinesSection({ blood_sorcery: `dots: 2\nrituals:${rituals}` });
    const noRite = sheet(sorcery(" []"), "Tremere");
    const ritual2 = sheet(sorcery("\n  - name: Ward against Ghouls\n    level: 2"), "Tremere");
    const ritualNoLevel = sheet(sorcery("\n  - Blood Walk"), "Tremere");
    expect(priceChanges(noRite, ritual2)).toEqual([{ label: "Ritual: Ward against Ghouls", cost: 6 }]);
    expect(priceChanges(noRite, ritualNoLevel)).toEqual([{ label: "Ritual: Blood Walk", cost: null }]);
    expect(totalCost(priceChanges(noRite, ritualNoLevel))).toBe(0);
  });

  it("ceremonies and formulae are priced like rituals", () => {
    const obl = (c: string) => disciplinesSection({ oblivion: `dots: 1\nceremonies:${c}` });
    expect(priceChanges(sheet(obl(" []"), "Hecata"), sheet(obl("\n  - name: Gift of False Life\n    level: 1"), "Hecata"))).toEqual([
      { label: "Ceremony: Gift of False Life", cost: 3 },
    ]);
    const alc = (f: string) => disciplinesSection({ thin_blood_alchemy: `dots: 1\nformulae:${f}` });
    expect(priceChanges(sheet(alc(" []"), "Thin-blood"), sheet(alc("\n  - name: Far Reach\n    level: 1"), "Thin-blood"))).toEqual([
      { label: "Formula: Far Reach", cost: 3 },
    ]);
  });

  it("lists purchases in order: attributes, skills, specialties, Disciplines, rites, Blood Potency, advantages", () => {
    const before = sheet(
      `blood_potency: 1\nattributes:\n  wits: 2\nskills:\n  occult: 1\n${disciplinesSection({ blood_sorcery: "dots: 1\nrituals: []" })}merits:\n  Resources: 1\n`,
      "Tremere",
    );
    const after = sheet(
      `blood_potency: 2\nattributes:\n  wits: 3\nskills:\n  occult: 2\nspecialties:\n  occult: [Rituals]\n${disciplinesSection({ blood_sorcery: "dots: 2\nrituals:\n  - name: Ward against Ghouls\n    level: 2" })}merits:\n  Resources: 2\n`,
      "Tremere",
    );
    expect(priceChanges(before, after).map((p) => p.label)).toEqual([
      "Wits 2 → 3",
      "Occult 1 → 2",
      "Specialty: Occult (Rituals)",
      "Blood Sorcery 1 → 2",
      "Ritual: Ward against Ghouls",
      "Blood Potency 1 → 2",
      "Resources 1 → 2",
    ]);
    expect(totalCost(priceChanges(before, after))).toBe(15 + 6 + 3 + 10 + 6 + 20 + 3);
  });

  it("never charged: lowering, play values, maximums, clan, earned, powers, flaws", () => {
    const str3 = sheet("attributes:\n  strength: 3\n");
    const str2 = sheet("attributes:\n  strength: 2\n");
    const hunger1 = sheet("tracking:\n  hunger: 1\n  health: { max: 9 }\n");
    const hunger3 = sheet("tracking:\n  hunger: 3\n  health: { max: 10 }\n");
    const noPower = sheet(disciplinesSection({ potence: "dots: 1" }));
    const withPower = sheet(disciplinesSection({ potence: "dots: 1\npowers:\n  - Lethal Body" }));
    const earned10 = sheet("tracking:\n  experience: { earned: 10, spent: 0 }\n");
    const earned20 = sheet("tracking:\n  experience: { earned: 20, spent: 0 }\n");
    const noFlaw = sheet("");
    const withFlaw = sheet("flaws:\n  Prey Exclusion: 1\n");
    const brujah = sheet("");
    const toreadorSheet = sheet("", "Toreador");
    for (const [a, b] of [[str3, str2], [hunger1, hunger3], [noPower, withPower], [earned10, earned20], [noFlaw, withFlaw], [brujah, toreadorSheet]]) {
      expect(priceChanges(a, b)).toEqual([]);
    }
  });
});

describe("disciplineRate", () => {
  it("Discipline rates: in clan 5, other 7, Caitiff 6, thin-blood Alchemy 5 / Auspex 7, unknown clan 7, Storyteller-made 7", () => {
    expect(disciplineRate("presence", toreador)).toBe(5);
    expect(disciplineRate("dominate", toreador)).toBe(7);
    expect(disciplineRate("dominate", caitiff)).toBe(6);
    expect(disciplineRate("thin_blood_alchemy", thinBlood)).toBe(5);
    expect(disciplineRate("auspex", thinBlood)).toBe(7);
    expect(disciplineRate("presence", moonborn)).toBe(7);
    expect(disciplineRate("bloodlust", toreador)).toBe(7);
  });
});

describe("TRAIT_COSTS", () => {
  it("TRAIT_COSTS lists the eleven rows, ceremonies flagged", () => {
    expect(TRAIT_COSTS).toHaveLength(11);
    expect(TRAIT_COSTS.find((r) => r.trait === "Oblivion ceremony")?.note).toBe("not in the core table; priced like rituals");
  });
});
