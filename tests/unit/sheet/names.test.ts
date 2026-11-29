import { describe, expect, test } from "vitest";
import { ATTRIBUTES, DISCIPLINES, RULES, SKILLS, canonicalKey, inClanDisciplines, resolveClan } from "@/lib/sheet/names";

describe("names", () => {
  test("canonicalKey folds case and spaces", () => {
    expect(canonicalKey("Animal Ken")).toBe("animal_ken");
    expect(canonicalKey("  STRENGTH ")).toBe("strength");
    expect(canonicalKey("thin-blood alchemy")).toBe("thin_blood_alchemy");
  });

  test("resolveClan knows clans, aliases and exceptions", () => {
    expect(resolveClan("ministry")).toEqual({ label: "The Ministry", key: "ministry", kind: "clan" });
    expect(resolveClan("Banu Haqim").key).toBe("banu_haqim");
    expect(resolveClan("Thinblood")).toEqual({ label: "Thin-blood", key: "thin_blood", kind: "thin-blood" });
    expect(resolveClan("caitiff").kind).toBe("caitiff");
    expect(resolveClan("Salubri Antitribu")).toEqual({ label: "Salubri Antitribu", key: null, kind: "custom" });
  });

  test("in-clan disciplines come from rules data", () => {
    expect(inClanDisciplines(resolveClan("Toreador"))).toEqual(["auspex", "celerity", "presence"]);
    expect(inClanDisciplines(resolveClan("Caitiff"))).toEqual([]);
    expect(inClanDisciplines(resolveClan("Nobody"))).toEqual([]);
  });

  test("rules data is flagged unverified", () => expect(RULES.verified).toBe(false));

  test("lists have the V5 sizes", () => {
    expect(ATTRIBUTES).toHaveLength(9);
    expect(SKILLS).toHaveLength(27);
    expect(DISCIPLINES).toHaveLength(12);
    expect(SKILLS).toContain("animal_ken");
  });

  test("blood potency table covers 0-10", () => {
    expect(RULES.bloodPotency.map((r) => r.level)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(RULES.bloodPotency[1]).toMatchObject({ surge: 2, mend: 1, rouseReroll: 1, baneSeverity: 2 });
  });
});
