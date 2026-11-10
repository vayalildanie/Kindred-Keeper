import { describe, expect, it } from "vitest";
import { CLAN_ACCENTS, contrastRatio } from "@/lib/clans";

describe("CLAN_ACCENTS", () => {
  it("has 16 clans", () => {
    expect(Object.keys(CLAN_ACCENTS)).toHaveLength(16);
  });

  it.each(Object.entries(CLAN_ACCENTS))("%s accent meets 3:1 on the background", (_k, hex) => {
    expect(contrastRatio(hex, "#0b0c10")).toBeGreaterThanOrEqual(3);
  });

  it("computes known ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
});
