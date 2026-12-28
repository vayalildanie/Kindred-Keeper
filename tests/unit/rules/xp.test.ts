import { describe, expect, it } from "vitest";
import { TRAIT_COSTS, costOfAdding, costOfEntry, disciplineRate, nextSpecialtyCost, priceChanges, totalCost } from "@/lib/rules/xp";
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
      "Ritual: Ward against Ghouls (free with a dot)",
      "Blood Potency 1 → 2",
      "Resources 1 → 2",
    ]);
    expect(totalCost(priceChanges(before, after))).toBe(15 + 6 + 3 + 10 + 0 + 20 + 3);
  });

  it("never charged: lowering, play values, maximums, clan, earned, powers, a flaw taken away", () => {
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
    const withMerit = sheet("merits:\n  Beautiful: 2\n");
    const brujah = sheet("");
    const toreadorSheet = sheet("", "Toreador");
    for (const [a, b] of [[str3, str2], [hunger1, hunger3], [noPower, withPower], [earned10, earned20], [withFlaw, noFlaw], [withMerit, noFlaw], [brujah, toreadorSheet]]) {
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
    expect(TRAIT_COSTS.find((r) => r.trait === "New specialty")?.note).toBe("the first in Academics, Craft, Performance and Science is free once the skill has a dot");
  });
});

describe("a rite comes free with each new dot (1.05 part B)", () => {
  const sorcery = (dots: number, rituals: [string, number][]) =>
    sheet(disciplinesSection({ blood_sorcery: `dots: ${dots}\nrituals:${rituals.length ? rituals.map(([n, l]) => `\n  - name: ${n}\n    level: ${l}`).join("") : " []"}` }), "Tremere");

  it("a new Blood Sorcery dot brings one free ritual; a second ritual costs level × 3", () => {
    const start = sorcery(1, []);
    const one = sorcery(2, [["Ward against Ghouls", 2]]);
    expect(priceChanges(start, one)).toEqual([
      { label: "Blood Sorcery 1 → 2", cost: 10 },
      { label: "Ritual: Ward against Ghouls (free with a dot)", cost: 0 },
    ]);
    const two = sorcery(2, [["Ward against Ghouls", 2], ["Blood Walk", 1]]);
    expect(totalCost(priceChanges(start, two))).toBe(10 + 3);
  });

  it("the free one is the highest-level new ritual", () => {
    const p = priceChanges(sorcery(1, []), sorcery(2, [["Blood Walk", 1], ["Ward against Ghouls", 2]]));
    expect(p).toContainEqual({ label: "Ritual: Ward against Ghouls (free with a dot)", cost: 0 });
    expect(p).toContainEqual({ label: "Ritual: Blood Walk", cost: 3 });
  });

  it("a ritual kept after its dot is refunded is charged", () =>
    expect(totalCost(priceChanges(sorcery(1, []), sorcery(1, [["Ward against Ghouls", 2]])))).toBe(6));

  it("refunding the dot and the ritual charges nothing", () => expect(priceChanges(sorcery(1, []), sorcery(1, []))).toEqual([]));

  it("Oblivion dots free a ceremony; Thin-blood Alchemy dots free a formula", () => {
    const obl = (dots: number, c: string) => sheet(disciplinesSection({ oblivion: `dots: ${dots}\nceremonies:${c}` }), "Lasombra");
    expect(totalCost(priceChanges(obl(0, " []"), obl(1, "\n  - name: Shadow Cast\n    level: 1")))).toBe(5);
    const tba = (dots: number, f: string) => sheet(disciplinesSection({ thin_blood_alchemy: `dots: ${dots}\nformulae:${f}` }), "Thin-blood");
    expect(priceChanges(tba(0, " []"), tba(1, "\n  - name: Far Reach\n    level: 1")).find((x) => x.label.startsWith("Formula"))?.cost).toBe(0);
  });

  it("powers cost nothing", () =>
    expect(priceChanges(sheet(disciplinesSection({ dominate: "dots: 1" })), sheet(disciplinesSection({ dominate: "dots: 1\npowers:\n  - name: Cloud Memory\n    level: 1" })))).toEqual([]));
});

describe("advantages and flaws added while spending (1.13)", () => {
  const mask2 = sheet("backgrounds:\n  Mask: 2\n");

  it("a name is priced by its dots over all three sections", () => {
    expect(priceChanges(mask2, sheet("merits:\n  Mask: 1\nbackgrounds:\n  Mask: 2\n"))).toEqual([{ label: "Mask 2 → 3", cost: 3 }]);
    expect(priceChanges(sheet(""), sheet("merits:\n  Mask: 1\nbackgrounds:\n  mask: 2\n"))).toEqual([{ label: "Mask 0 → 3", cost: 9 }]);
  });

  it("one moved to another section isn't bought", () => expect(priceChanges(mask2, sheet("merits:\n  Mask: 2\n"))).toEqual([]));

  it("a new flaw is listed last, at 0", () => {
    expect(priceChanges(sheet(""), sheet("flaws:\n  Enemy: 1\n"))).toEqual([{ label: "Flaw: Enemy 0 → 1", cost: 0 }]);
    expect(priceChanges(sheet(""), sheet("flaws:\n  Enemy: 1\nmerits:\n  Beautiful: 2\n"))).toEqual([
      { label: "Beautiful 0 → 2", cost: 6 },
      { label: "Flaw: Enemy 0 → 1", cost: 0 },
    ]);
  });

  it("costOfAdding is what the session would pay for one more entry", () => {
    expect(costOfAdding(mask2, mask2, "merits", "Mask", 1)).toBe(3);
    expect(costOfAdding(mask2, mask2, "backgrounds", "", 2)).toBe(6);
    expect(costOfAdding(mask2, mask2, "flaws", "Enemy", 2)).toBe(0);
    // Taken away earlier in the session and added back: only the extra dot costs.
    expect(costOfAdding(mask2, sheet(""), "backgrounds", " mask ", 3)).toBe(3);
  });
});

describe("costOfEntry: what one entry has cost this session (1.14)", () => {
  const haven = (n: number) => sheet(`backgrounds:\n  Haven: ${n}\n`);
  it("counts from its dots at the start, or 0 when it's new", () => {
    expect(costOfEntry(haven(2), haven(4), "backgrounds", "Haven")).toEqual({ from: 2, to: 4, cost: 6 });
    expect(costOfEntry(sheet(""), haven(2), "backgrounds", "haven")).toEqual({ from: 0, to: 2, cost: 6 });
    expect(costOfEntry(haven(2), haven(1), "backgrounds", "Haven")).toEqual({ from: 2, to: 1, cost: 0 });
  });
  it("the same name in another list isn't counted in", () => {
    const mask = (merit: number) => sheet(`merits:\n  Mask: ${merit}\nbackgrounds:\n  Mask: 3\n`);
    expect(costOfEntry(mask(1), mask(2), "merits", "Mask")).toEqual({ from: 1, to: 2, cost: 3 });
  });
  it("a flaw costs nothing", () => {
    expect(costOfEntry(sheet("flaws:\n  Enemy: 1\n"), sheet("flaws:\n  Enemy: 3\n"), "flaws", "Enemy")).toEqual({ from: 1, to: 3, cost: 0 });
  });
});

describe("specialties: a free first one in four skills (1.14)", () => {
  const with_ = (skill: string, dots: number, ...names: string[]) =>
    sheet(`skills:\n  ${skill}: ${dots}\n${names.length ? `specialties:\n  ${skill}: [${names.join(", ")}]\n` : ""}`);
  const bought = (a: ReturnType<typeof sheet>, b: ReturnType<typeof sheet>) => priceChanges(a, b).filter((p) => p.label.startsWith("Specialty"));

  it.each(["academics", "craft", "performance", "science"])("%s: the first is free, the next costs 3", (skill) => {
    const label = skill[0].toUpperCase() + skill.slice(1);
    expect(bought(with_(skill, 2), with_(skill, 2, "Poetry", "Law"))).toEqual([
      { label: `Specialty: ${label} (Poetry) (free first one)`, cost: 0 },
      { label: `Specialty: ${label} (Law)`, cost: 3 },
    ]);
  });
  it("every other skill's first costs 3", () => {
    expect(bought(with_("stealth", 2), with_("stealth", 2, "Crowds"))).toEqual([{ label: "Specialty: Stealth (Crowds)", cost: 3 }]);
  });
  it("Craft without a dot costs 3, and becomes free with its first dot in the same session", () => {
    expect(bought(with_("craft", 0), with_("craft", 0, "Sewing"))).toEqual([{ label: "Specialty: Craft (Sewing)", cost: 3 }]);
    expect(bought(with_("craft", 0), with_("craft", 1, "Sewing"))).toEqual([{ label: "Specialty: Craft (Sewing) (free first one)", cost: 0 }]);
  });
  it("a skill that began with one has had its free one, a swap included; taking a new one off costs nothing", () => {
    expect(bought(with_("academics", 2, "Law"), with_("academics", 2, "Poetry"))).toEqual([{ label: "Specialty: Academics (Poetry)", cost: 3 }]);
    expect(bought(with_("academics", 2, "Law"), with_("academics", 2))).toEqual([]);
  });
  it("nextSpecialtyCost is what one more would add", () => {
    expect(nextSpecialtyCost(with_("academics", 2), with_("academics", 2), "academics")).toBe(0);
    expect(nextSpecialtyCost(with_("academics", 2), with_("academics", 2, "Law"), "academics")).toBe(3);
    expect(nextSpecialtyCost(with_("stealth", 2), with_("stealth", 2), "stealth")).toBe(3);
    expect(nextSpecialtyCost(with_("craft", 0), with_("craft", 0), "craft")).toBe(3);
  });
});
