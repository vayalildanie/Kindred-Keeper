import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PowerCard } from "@/components/neon/power-card";
import type { ListEntry } from "@/lib/powers/list";

function entry(overrides: Partial<ListEntry>): ListEntry {
  return {
    name: "Test Power",
    discipline: "dominate",
    kind: "power",
    level: 1,
    cost: "Free",
    amalgam: null,
    prerequisite: null,
    dicePool: null,
    opposingPool: null,
    duration: "One scene",
    effect: "Erase a recent memory.",
    notes: null,
    source: ["Corebook"],
    approved: true,
    ...overrides,
  };
}

describe("PowerCard inline notes (1.06)", () => {
  it("appends notes in parentheses to effect without a separate .pc-n block", () => {
    const { container } = render(<PowerCard entry={entry({ effect: "Erase a recent memory.", notes: "Mortals only." })} />);
    expect(container.querySelector(".pc-n")).toBeNull();
    expect(container.querySelector(".pc-e")?.textContent).toBe("Erase a recent memory. (Mortals only.)");
  });

  it("renders effect alone with no parentheses when notes is null", () => {
    const { container } = render(<PowerCard entry={entry({ effect: "See in pitch darkness.", notes: null })} />);
    expect(container.querySelector(".pc-e")?.textContent).toBe("See in pitch darkness.");
  });

  it("renders notes in parentheses with no leading space when effect is null", () => {
    const { container } = render(<PowerCard entry={entry({ effect: null, notes: "Storyteller discretion." })} />);
    expect(container.querySelector(".pc-n")).toBeNull();
    expect(container.querySelector(".pc-e")?.textContent).toBe("(Storyteller discretion.)");
  });
});
