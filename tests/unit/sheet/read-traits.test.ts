import { describe, expect, test } from "vitest";
import { open } from "./open";

describe("readSheet: identity and traits", () => {
  test("unlisted attributes are 1, skills 0", () => {
    const { sheet } = open("");
    expect(sheet.attributes.wits).toBe(1);
    expect(sheet.skills.animal_ken).toBe(0);
  });
  test("odd spelling maps to canonical keys", () => {
    const { sheet, warnings } = open("attributes:\n  STRENGTH: 3\nskills:\n  Animal Ken: 2\n");
    expect(sheet.attributes.strength).toBe(3);
    expect(sheet.skills.animal_ken).toBe(2);
    expect(warnings).toEqual([]);
  });
  test("quoted number, blank and junk", () => {
    const { sheet, warnings } = open('attributes:\n  strength: "3"\n  dexterity:\n  stamina: lots\n');
    expect(sheet.attributes).toMatchObject({ strength: 3, dexterity: 1, stamina: 1 });
    expect(warnings.map((w) => [w.code, w.line])).toEqual([["bad-number", 7]]);
  });
  test("a fraction is not a whole number", () => {
    expect(open("skills:\n  brawl: 2.5\n").warnings[0].code).toBe("bad-number");
  });
  test("out of range is clamped and warned", () => {
    const { sheet, warnings } = open("skills:\n  brawl: 7\nattributes:\n  wits: 0\n");
    expect(sheet.skills.brawl).toBe(5);
    expect(sheet.attributes.wits).toBe(1);
    expect(warnings.map((w) => w.code)).toEqual(["out-of-range", "out-of-range"]);
  });
  test("unknown skill is kept as extra and warned", () => {
    const { sheet, warnings } = open("skills:\n  hacking: 2\n");
    expect(warnings[0].code).toBe("unknown-skill");
    expect(sheet.extras).toContainEqual({ key: "skills.hacking", value: 2 });
  });
  test("unknown attribute is kept as extra and warned", () => {
    const { sheet, warnings } = open("attributes:\n  luck: 3\n");
    expect(warnings[0].code).toBe("unknown-attribute");
    expect(sheet.extras).toContainEqual({ key: "attributes.luck", value: 3 });
  });
  test("specialties: list or single text; 0-dot skill warns", () => {
    const { sheet, warnings } = open("skills:\n  occult: 2\nspecialties:\n  occult: [Ghosts, Grimoires]\n  Animal Ken: Dogs\n");
    expect(sheet.specialties).toEqual({ occult: ["Ghosts", "Grimoires"], animal_ken: ["Dogs"] });
    expect(warnings.map((w) => [w.code, w.line])).toEqual([["specialty-no-dots", 8]]);
  });
  test("identity fields and blood potency default", () => {
    const { sheet } = open("predator_type: Siren\ngeneration: 12\nsire: Marcel\nconcept: Singer\nambition: Fame\ndesire: Applause\n");
    expect(sheet).toMatchObject({
      predatorType: "Siren", generation: 12, sire: "Marcel", concept: "Singer", ambition: "Fame", desire: "Applause", bloodPotency: 1,
    });
    expect(open("", "Thin-blood").sheet.bloodPotency).toBe(0);
    expect(open("blood_potency: 3\n").sheet.bloodPotency).toBe(3);
  });
  test("final review I2: a section in the wrong shape warns and is kept", () => {
    const one = open("attributes:\n  strength:2\n");
    expect(one.warnings.map((w) => [w.code, w.line])).toEqual([["not-a-section", 5]]);
    expect(one.sheet.extras).toContainEqual({ key: "attributes", value: "strength:2" });
    const list = open("merits:\n  - Haven\n  - Herd\n");
    expect(list.warnings.map((w) => w.code)).toEqual(["not-a-section"]);
    expect(list.sheet.extras).toContainEqual({ key: "merits", value: ["Haven", "Herd"] });
  });
  test("final review I2: blank sections stay silent", () => {
    expect(open("merits:\nskills:\ntracking:\n").warnings).toEqual([]);
  });
  test("generation out of range warns", () => {
    const r = open("generation: 2\n");
    expect(r.sheet.generation).toBe(4);
    expect(r.warnings[0].code).toBe("out-of-range");
  });
  test("predator type on thin-blood is ignored with a note", () => {
    const r = open("predator_type: Alleycat\n", "Thin-blood");
    expect(r.sheet.predatorType).toBeNull();
    expect(r.warnings[0].code).toBe("predator-thin-blood");
  });

  const notes = (body: string, clan?: string) => open(body, clan).warnings.map((w) => [w.code, w.path.join("."), w.line, w.message]);
  test("Blood Potency outside the generation is kept, with a note (1.14)", () => {
    expect(open("generation: 13\nblood_potency: 5\n").sheet.bloodPotency).toBe(5);
    expect(notes("generation: 13\nblood_potency: 5\n")).toEqual([
      ["blood-potency-range", "blood_potency", 5, "Blood Potency 5 is outside what 13th generation allows (1 to 3); kept as written"],
    ]);
    expect(notes("generation: 8\nblood_potency: 1\n")[0][3]).toBe("Blood Potency 1 is outside what 8th generation allows (2 to 6); kept as written");
    expect(notes("generation: 14\nblood_potency: 1\n")[0][3]).toBe("Blood Potency 1 is outside what 14th generation allows (0); kept as written");
    expect(notes("blood_potency: 9\n")).toEqual([]);
  });
  test("a thin-blood with Blood Potency, or a low generation, gets one note for each (1.14)", () => {
    const r = open("generation: 12\nblood_potency: 2\n", "Thin-blood");
    expect(r.sheet).toMatchObject({ generation: 12, bloodPotency: 2 });
    expect(notes("generation: 12\nblood_potency: 2\n", "Thin-blood")).toEqual([
      ["thin-blood-generation", "generation", 4, "Thin-bloods are 14th to 16th generation; 12 is kept as written"],
      ["blood-potency-range", "blood_potency", 5, "Thin-bloods have Blood Potency 0; 2 is kept as written"],
    ]);
    expect(notes("generation: 15\nblood_potency: 0\n", "Thin-blood")).toEqual([]);
  });
  test("a Blood Potency nobody wrote is the nearest to 1 the generation allows, with no note (1.14)", () => {
    for (const [gen, bp] of [[8, 2], [4, 5], [12, 1], [15, 0]]) {
      const r = open(`generation: ${gen}\nblood_potency:\n`);
      expect([r.sheet.bloodPotency, r.warnings]).toEqual([bp, []]);
    }
    expect(open("generation: 8\n").sheet.bloodPotency).toBe(2);
  });
  test("one specialty per dot, Craft up to 5 (1.14)", () => {
    const body = (skills: string, specs: string) => `skills:\n  ${skills}\nspecialties:\n  ${specs}\n`;
    expect(open(body("stealth: 1", "stealth: [Crowds, Woods]")).sheet.specialties.stealth).toEqual(["Crowds", "Woods"]);
    expect(notes(body("stealth: 1", "stealth: [Crowds, Woods]"))).toEqual([
      ["too-many-specialties", "specialties.stealth", 7, "Stealth has 2 specialties but holds 1; kept as written"],
    ]);
    expect(notes(body("animal_ken: 2", "animal_ken: [a, b, c]"))[0][3]).toBe("Animal Ken has 3 specialties but holds 2; kept as written");
    expect(notes(body("craft: 0", "craft: [Sewing, Carving]"))).toEqual([]);
    expect(notes(body("craft: 0", "craft: [a, b, c, d, e, f]"))[0][3]).toBe("Craft has 6 specialties but holds 5; kept as written");
    expect(notes(body("stealth: 0", "stealth: [Crowds, Woods]")).map((n) => n[0])).toEqual(["specialty-no-dots"]);
  });
});
