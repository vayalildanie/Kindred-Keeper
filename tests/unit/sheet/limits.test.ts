import { describe, expect, it } from "vitest";
import { ADVANTAGE_DOTS_MAX, GENERATIONS, THIN_BLOOD_GENERATIONS, bloodPotencyLimits, limitsText, ordinal, specialtyLimit } from "@/lib/sheet/limits";
import { resolveClan } from "@/lib/sheet/names";

const clan = resolveClan;

describe("limits by generation and dots (1.14)", () => {
  it.each([[4, 5, 10], [5, 4, 9], [6, 3, 8], [7, 3, 7], [8, 2, 6], [9, 2, 5], [10, 1, 4], [11, 1, 4], [12, 1, 3], [13, 1, 3], [14, 0, 0], [15, 0, 0], [16, 0, 0]])(
    "generation %i allows Blood Potency %i to %i",
    (generation, min, max) => expect(bloodPotencyLimits({ clan: clan("Brujah"), generation })).toEqual({ min, max }),
  );
  it("no generation has no limit, except for thin-bloods", () => {
    expect(bloodPotencyLimits({ clan: clan("Brujah"), generation: null })).toEqual({ min: 0, max: 10 });
    expect(bloodPotencyLimits({ clan: clan("Thin-blood"), generation: null })).toEqual({ min: 0, max: 0 });
    expect(bloodPotencyLimits({ clan: clan("Thin-blood"), generation: 10 })).toEqual({ min: 0, max: 0 });
  });
  it("one specialty per dot, Craft up to 5", () => {
    expect([specialtyLimit("stealth", 0), specialtyLimit("stealth", 3), specialtyLimit("craft", 0), specialtyLimit("craft", 2)]).toEqual([0, 3, 5, 5]);
  });
  it("the choices and their words", () => {
    expect(GENERATIONS).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(THIN_BLOOD_GENERATIONS).toEqual([14, 15, 16]);
    expect(ADVANTAGE_DOTS_MAX).toBe(6);
    expect(ordinal(10)).toBe("10th");
    expect(limitsText({ min: 1, max: 4 })).toBe("1 to 4");
    expect(limitsText({ min: 0, max: 0 })).toBe("0");
  });
});
