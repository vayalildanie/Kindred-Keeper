import { describe, expect, it } from "vitest";
import type { Box } from "@/lib/rules/ratings";
import { healthMax, resizeTrack, willpowerMax } from "@/lib/rules/vitals";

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
  it("does not mutate input", () => {
    const t: Box[] = ["superficial"];
    resizeTrack(t, 3);
    expect(t).toEqual(["superficial"]);
  });
});
