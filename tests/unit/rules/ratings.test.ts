import { describe, expect, it } from "vitest";
import { cycleBox, type Box } from "@/lib/rules/ratings";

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
