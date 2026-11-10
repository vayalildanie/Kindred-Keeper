import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DiceTray } from "@/components/dice/dice-tray";

describe("DiceTray", () => {
  it("names every tile, marking Hunger dice", () => {
    render(
      <DiceTray
        roll={{
          difficulty: 0,
          rerolled: false,
          dice: [
            { value: 10, hunger: false },
            { value: 7, hunger: false },
            { value: 10, hunger: true },
            { value: 1, hunger: true },
          ],
        }}
      />,
    );
    expect(screen.getAllByRole("img").map((el) => el.getAttribute("aria-label"))).toEqual([
      "10",
      "7",
      "10, Hunger",
      "1, Hunger",
    ]);
    expect(screen.getByRole("img", { name: "10, Hunger" })).toHaveAttribute("data-die", "hunger");
  });

  it("uses the muted foreground for regular misses and clan tokens for Hunger dice", () => {
    render(
      <DiceTray
        roll={{
          difficulty: 0,
          rerolled: false,
          dice: [
            { value: 3, hunger: false },
            { value: 8, hunger: true },
            { value: 2, hunger: true },
          ],
        }}
      />,
    );
    expect(screen.getByRole("img", { name: "3" })).toHaveClass("text-muted-foreground");
    expect(screen.getByRole("img", { name: "8, Hunger" })).toHaveClass("bg-clan", "text-clan-fg");
    expect(screen.getByRole("img", { name: "2, Hunger" })).toHaveClass("text-clan-text");
  });
});
