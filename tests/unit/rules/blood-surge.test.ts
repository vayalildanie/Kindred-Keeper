import { describe, expect, it } from "vitest";
import { mendAmount, surgeDice } from "@/lib/rules/blood-surge";

describe("surgeDice", () => {
  it("follows Blood Potency", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(surgeDice)).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });
  it("clamps values outside 0-10", () => {
    expect(surgeDice(-1)).toBe(1);
    expect(surgeDice(12)).toBe(6);
  });
});

describe("mendAmount", () => {
  it("follows Blood Potency", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(mendAmount)).toEqual([1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5]);
  });
  it("clamps values outside 0-10", () => {
    expect(mendAmount(-1)).toBe(1);
    expect(mendAmount(12)).toBe(5);
  });
});
