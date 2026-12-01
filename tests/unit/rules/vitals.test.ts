import { describe, expect, it } from "vitest";
import type { Box } from "@/lib/rules/ratings";
import { countsFromTrack, trackFromCounts } from "@/lib/rules/vitals";

describe("countsFromTrack / trackFromCounts", () => {
  it("counts damage", () => {
    expect(countsFromTrack(["", "superficial", "aggravated", "superficial"])).toEqual({
      superficial: 2,
      aggravated: 1,
    });
  });
  it("builds a track, aggravated first", () => {
    expect(trackFromCounts(5, { superficial: 2, aggravated: 1 })).toEqual([
      "aggravated",
      "superficial",
      "superficial",
      "",
      "",
    ]);
  });
  it("clamps to length, aggravated winning", () => {
    expect(trackFromCounts(3, { superficial: 2, aggravated: 2 })).toEqual(["aggravated", "aggravated", "superficial"]);
    expect(trackFromCounts(2, { superficial: 0, aggravated: 5 })).toEqual(["aggravated", "aggravated"]);
  });
  it("clamps negative and non-integer counts and lengths", () => {
    expect(trackFromCounts(2, { superficial: -1, aggravated: NaN })).toEqual(["", ""]);
    expect(trackFromCounts(-1, { superficial: 1, aggravated: 0 })).toEqual([]);
    expect(trackFromCounts(3, { superficial: 1.7, aggravated: 0 })).toEqual(["superficial", "", ""]);
  });
  it("round-trips any track into aggravated-first order", () => {
    const t: Box[] = ["aggravated", "superficial", "superficial", "", "aggravated", ""];
    expect(trackFromCounts(t.length, countsFromTrack(t))).toEqual(["aggravated", "aggravated", "superficial", "superficial", "", ""]);
    expect(trackFromCounts(0, countsFromTrack([]))).toEqual([]);
  });
});
