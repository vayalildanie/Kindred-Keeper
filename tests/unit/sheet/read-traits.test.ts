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
    const { sheet, warnings } = open("skills:\n  occult: 1\nspecialties:\n  occult: [Ghosts, Grimoires]\n  Animal Ken: Dogs\n");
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
});
