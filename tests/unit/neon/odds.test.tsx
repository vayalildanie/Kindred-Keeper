import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { rollFaces, seedMarguerite } from "./helpers";

// Marguerite: Dexterity 3 + Stealth 2 = 5 dice, Hunger 2, Blood Potency 1 (Blood Surge +2).
beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Command line for rolls and commands" });
const preview = () => screen.getByTestId("dice-preview");
const toMore = () => userEvent.click(screen.getByRole("button", { name: "More" }));
const oddsSwitch = () => screen.getByRole("switch", { name: "Calculate the odds" });

describe("the odds in About to roll (v1.12)", () => {
  it("a roll with a difficulty shows its chances out of 100", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 3");
    for (const text of ["Success 51/100", "critical 2/100", "messy critical 6/100", "Failure 49/100", "bestial 13/100"]) {
      expect(preview()).toHaveTextContent(text);
    }
  });

  it("a roll without a difficulty shows none", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth)");
    expect(preview()).toHaveClass("on");
    expect(preview()).not.toHaveTextContent("/100");
  });

  it("inline Blood Surge counts the chance that Hunger rises, except at Hunger 5", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) bs + diff 3");
    expect(preview()).toHaveTextContent("Success 78/100");
    expect(preview()).toHaveTextContent("Counts the 5 in 10 chance that Hunger rises first.");
    await userEvent.clear(input());
    await userEvent.type(input(), "hunger 5{Enter}(dex, stealth) bs + diff 3");
    expect(preview()).toHaveTextContent(/Success \d+\/100/);
    expect(preview()).not.toHaveTextContent("Counts the 5 in 10 chance");
  });

  it("a Willpower re-roll keeps the other dice as they lie", async () => {
    rollFaces([8, 4, 2, 6, 1]);
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 3{Enter}willpower");
    for (const text of ["Success 75/100", "critical 1/100", "Failure 25/100", "bestial 25/100"]) {
      expect(preview()).toHaveTextContent(text);
    }
    expect(preview()).not.toHaveTextContent("messy");
  });

  it("the Rolling flash after a pool chip has none", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 3");
    await userEvent.clear(input());
    await userEvent.click(screen.getByRole("button", { name: "(dex, stealth)" }));
    expect(preview()).toHaveTextContent("Rolling");
    expect(preview()).not.toHaveTextContent("/100");
  });

  it("Calculate the odds is a switch in Settings: on at first, and remembered when off", async () => {
    const first = render(<NeonShell />);
    await toMore();
    expect(oddsSwitch()).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("On: About to Roll shows your chances out of 100 when the roll has a difficulty.")).toBeInTheDocument();
    expect(screen.getAllByRole("switch").map((s) => s.textContent)).toEqual(["Toggle Dice Symbols", "Calculate the odds", "Notes on Your File", "Include Receipts"]);
    await userEvent.click(oddsSwitch());
    expect(oddsSwitch()).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("Off: About to Roll shows the dice only.")).toBeInTheDocument();
    expect(localStorage.getItem("kk.odds")).toBe("off");
    first.unmount();
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 3");
    expect(preview()).toHaveTextContent("5 dice · diff 3");
    expect(preview()).not.toHaveTextContent("/100");
  });
});
