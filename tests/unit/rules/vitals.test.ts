import { describe, expect, it } from "vitest";
import type { Box } from "@/lib/rules/ratings";
import {
  countsFromTrack,
  healthMax,
  normaliseTrack,
  resizeTrack,
  trackFromCounts,
  willpowerMax,
} from "@/lib/rules/vitals";

describe("vitals", () => {
  it("computes maxima", () => {
    expect(healthMax(2)).toBe(5);
    expect(willpowerMax(3, 2)).toBe(5);
  });
  it("grows keeping marks", () => {
    const t: Box[] = ["aggravated", "superficial"];
    expect(resizeTrack(t, 4)).toEqual(["aggravated", "superficial", "", ""]);
  });
  it("truncates from the end", () => {
    const t: Box[] = ["aggravated", "superficial", "", "superficial"];
    expect(resizeTrack(t, 2)).toEqual(["aggravated", "superficial"]);
  });
  it("normalises its output (R12)", () => {
    const t: Box[] = ["", "superficial", "aggravated"];
    expect(resizeTrack(t, 4)).toEqual(["aggravated", "superficial", "", ""]);
  });
  it("does not mutate input", () => {
    const t: Box[] = ["superficial"];
    resizeTrack(t, 3);
    expect(t).toEqual(["superficial"]);
  });
});

describe("normaliseTrack (R12)", () => {
  it("orders aggravated, then superficial, then empty", () => {
    const t: Box[] = ["", "superficial", "aggravated", "", "superficial", "aggravated"];
    expect(normaliseTrack(t)).toEqual(["aggravated", "aggravated", "superficial", "superficial", "", ""]);
  });
  it("keeps length and does not mutate", () => {
    const t: Box[] = ["superficial", ""];
    expect(normaliseTrack(t)).toEqual(["superficial", ""]);
    const u: Box[] = ["", "aggravated"];
    normaliseTrack(u);
    expect(u).toEqual(["", "aggravated"]);
  });
  it("handles an empty track", () => {
    expect(normaliseTrack([])).toEqual([]);
  });
});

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
  it("round-trips: trackFromCounts(countsFromTrack(t)) equals normaliseTrack(t)", () => {
    const tracks: Box[][] = [
      [],
      ["", "", ""],
      ["superficial", "", "aggravated"],
      ["aggravated", "superficial", "superficial", "", "aggravated", ""],
    ];
    for (const t of tracks) {
      expect(trackFromCounts(t.length, countsFromTrack(t))).toEqual(normaliseTrack(t));
    }
  });
});

describe("resizeTrack keeps damage when shrinking", () => {
  it("drops empty boxes before marks", () => {
    expect(resizeTrack(["", "", "aggravated"], 2)).toEqual(["aggravated", ""]);
  });
});
