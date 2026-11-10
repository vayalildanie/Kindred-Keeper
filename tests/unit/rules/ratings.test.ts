import { describe, expect, it } from "vitest";
import { clickRating, cycleBox, type Box } from "@/lib/rules/ratings";

describe("clickRating", () => {
  it("clears the top dot when clicked again", () => {
    expect(clickRating(3, 2)).toBe(2);
    expect(clickRating(1, 0)).toBe(0);
  });
  it("fills up to the clicked dot", () => {
    expect(clickRating(3, 4)).toBe(5);
    expect(clickRating(3, 0)).toBe(1);
  });
});

describe("cycleBox", () => {
  it("cycles through all states", () => {
    const order: Box[] = [];
    let b: Box = "";
    for (let i = 0; i < 4; i++) {
      b = cycleBox(b);
      order.push(b);
    }
    expect(order).toEqual(["superficial", "aggravated", "", "superficial"]);
  });
});
