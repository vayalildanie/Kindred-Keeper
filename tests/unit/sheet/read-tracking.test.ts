import { describe, expect, test } from "vitest";
import { isValidId } from "@/lib/sheet/read-tracking";
import { open } from "./open";

describe("readSheet: tracking", () => {
  test("defaults from attributes", () => {
    const { sheet, warnings } = open("attributes:\n  stamina: 3\n  composure: 2\n  resolve: 3\n");
    expect(sheet.tracking).toEqual({
      hunger: 1,
      health: { max: 6, superficial: 0, aggravated: 0, formula: 6 },
      willpower: { max: 5, superficial: 0, aggravated: 0, formula: 5 },
      humanity: { rating: 7, stains: 0 },
      experience: { earned: 0, spent: 0 },
      id: null,
    });
    expect(warnings).toEqual([]);
  });
  test("values are read", () => {
    const { sheet } = open(
      "tracking:\n  hunger: 3\n  health: { max: 4, superficial: 1, aggravated: 1 }\n  humanity: { rating: 6, stains: 2 }\n  experience: { earned: 15, spent: 10 }\n",
    );
    expect(sheet.tracking).toMatchObject({
      hunger: 3, health: { max: 4, superficial: 1, aggravated: 1 }, humanity: { rating: 6, stains: 2 }, experience: { earned: 15, spent: 10 },
    });
  });
  test("hand-set max is kept and noted", () => {
    const { sheet, warnings } = open("tracking:\n  health: { max: 8 }\n");
    expect(sheet.tracking.health).toMatchObject({ max: 8, formula: 4 });
    expect(warnings.map((w) => [w.code, w.line])).toEqual([["max-differs", 5]]);
  });
  test("damage clamps to max, stains to empty humanity boxes", () => {
    const { sheet } = open("tracking:\n  health: { max: 4, superficial: 3, aggravated: 3 }\n  humanity: { rating: 8, stains: 5 }\n");
    expect(sheet.tracking.health).toMatchObject({ superficial: 1, aggravated: 3 });
    expect(sheet.tracking.humanity.stains).toBe(2);
  });
  test("hunger above 5 is clamped", () => expect(open("tracking:\n  hunger: 9\n").sheet.tracking.hunger).toBe(5));
  test("spent above earned warns", () => {
    expect(open("tracking:\n  experience: { earned: 3, spent: 5 }\n").warnings[0].code).toBe("xp-overspent");
  });
  test("id: valid kept, malformed warned and dropped", () => {
    expect(open("tracking:\n  id: kk-7f3a2c\n").sheet.tracking.id).toBe("kk-7f3a2c");
    const r = open("tracking:\n  id: [1]\n");
    expect(r.sheet.tracking.id).toBeNull();
    expect(r.warnings[0].code).toBe("bad-id");
  });
  test("isValidId", () => {
    expect(isValidId("kk-000aaa")).toBe(true);
    expect(isValidId("kk-000AAA")).toBe(false);
    expect(isValidId(7)).toBe(false);
  });
  test("experience.log is an allowed extension", () => {
    expect(open("tracking:\n  experience: { earned: 1, spent: 0, log: [a] }\n").warnings).toEqual([]);
  });
});
