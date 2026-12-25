import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { rollFaces, seedMarguerite } from "./helpers";

// Marguerite: Dexterity 3 + Stealth 2 = 5 dice, Hunger 2, Willpower 1 superficial.
beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Command line for rolls and commands" });
const selected = () => input().value.slice(input().selectionStart!, input().selectionEnd!);
const preview = () => screen.getByTestId("dice-preview");
const log = () => screen.getByRole("complementary", { name: "Roll results" });
const chip = () => within(screen.getByRole("group", { name: "Quick rolls" })).getByRole("button", { name: "Willpower" });
const superficial = () => screen.queryAllByLabelText(/^Willpower box \d+: superficial/).length;

/** The app after `(dex, stealth) diff 3` landed 8 4 2, Hunger 6 1. */
async function rolled(faces = [8, 4, 2, 6, 1]) {
  rollFaces(faces);
  render(<NeonShell />);
  await userEvent.type(input(), "(dex, stealth) diff 3{Enter}");
}

describe("the Willpower chip writes the dice it suggests (v1.12)", () => {
  it("the chip writes the failed dice, selected, and spends nothing", async () => {
    await rolled();
    await userEvent.click(chip());
    expect(input()).toHaveValue("willpower 2 3");
    expect(input()).toHaveFocus();
    expect(selected()).toBe("2 3");
    expect(chip()).toHaveClass("sel");
    expect(superficial()).toBe(1);
    expect(log()).not.toHaveTextContent("willpower");
  });

  it("with one failed die it writes just that one", async () => {
    await rolled([8, 7, 2, 6, 1]);
    await userEvent.click(chip());
    expect(input()).toHaveValue("willpower 3");
    expect(selected()).toBe("3");
  });

  it("typing over the suggestion replaces it", async () => {
    await rolled();
    await userEvent.click(chip());
    await userEvent.keyboard("1");
    expect(input()).toHaveValue("willpower 1");
  });

  it("pressing the chip again runs the line as it stands", async () => {
    await rolled();
    await userEvent.click(chip());
    await userEvent.keyboard("2");
    await userEvent.click(chip());
    expect(input()).toHaveValue("");
    expect(superficial()).toBe(2);
    expect(log()).toHaveTextContent("› willpower 2");
    expect(log()).toHaveTextContent("re-roll of No.0001");
  });

  it("suggests from the roll, not from Hunger now", async () => {
    await rolled();
    await userEvent.type(input(), "hunger 5{Enter}");
    await userEvent.click(chip());
    expect(input()).toHaveValue("willpower 2 3");
  });

  it("tapping a trait starts a new roll", async () => {
    await rolled();
    await userEvent.click(chip());
    await userEvent.click(screen.getByRole("button", { name: "Stealth" }));
    expect(input()).toHaveValue("(stealth)");
    expect(chip()).not.toHaveClass("sel");
  });

  it("tapping a trait after a chained Willpower keeps the command before it (final review)", async () => {
    await rolled();
    await userEvent.type(input(), "rouse; willpower 2 3");
    await userEvent.click(screen.getByRole("button", { name: "Stealth" }));
    expect(input()).toHaveValue("rouse; (stealth)");
  });

  it("tells screen readers that the chip is ready to run, and why Willpower can't (final review)", async () => {
    await rolled();
    expect(chip()).toHaveAttribute("aria-pressed", "false");
    expect(input()).not.toHaveAttribute("aria-describedby");
    await userEvent.click(chip());
    expect(chip()).toHaveAttribute("aria-pressed", "true");
    expect(input()).not.toHaveAttribute("aria-describedby");
    await userEvent.keyboard("9");
    expect(input()).toHaveAccessibleDescription("There is no normal die 9");
    const rouse = within(screen.getByRole("group", { name: "Quick rolls" })).getByRole("button", { name: "Rouse" });
    expect(rouse).not.toHaveAttribute("aria-pressed");
  });

  it("replaces a roll that was being typed", async () => {
    await rolled();
    await userEvent.type(input(), "(str");
    await userEvent.click(chip());
    expect(input()).toHaveValue("willpower 2 3");
  });
});

describe("Willpower in About to roll (v1.12)", () => {
  it("shows kept and rerolled dice", async () => {
    await rolled();
    await userEvent.type(input(), "willpower");
    expect(preview()).toHaveClass("on");
    for (const text of ["About to roll", "2 dice · diff 3", "Keeping", "Rerolling", "Spends 1 Willpower."]) {
      expect(preview()).toHaveTextContent(text);
    }
    expect(within(preview()).getByRole("img")).toHaveAccessibleName(
      "Keeping normal die 1 (8) and Hunger dice 6, 1. Rerolling 2 (4) and 3 (2).",
    );
  });

  it("follows the numbers typed", async () => {
    await rolled();
    await userEvent.type(input(), "wp 1");
    expect(preview()).toHaveTextContent("1 die · diff 3");
    expect(within(preview()).getByRole("img")).toHaveAccessibleName("Keeping normal dice 2 (4), 3 (2) and Hunger dice 6, 1. Rerolling 1 (8).");
  });

  it("says nothing is kept when every die is rerolled", async () => {
    rollFaces([4, 2]);
    render(<NeonShell />);
    await userEvent.type(input(), "hunger 0{Enter}(2){Enter}willpower");
    expect(preview()).toHaveTextContent("2 dice");
    expect(preview()).not.toHaveTextContent("Keeping");
    expect(within(preview()).getByRole("img")).toHaveAccessibleName("Rerolling 1 (4) and 2 (2).");
  });

  it("says why it can't run", async () => {
    await rolled();
    await userEvent.type(input(), "willpower 9");
    expect(preview()).toHaveTextContent("About to roll");
    expect(preview()).toHaveTextContent("There is no normal die 9");
    expect(within(preview()).queryByRole("img")).toBeNull();
  });

  it("on a fresh character the chip says there is nothing to re-roll", async () => {
    render(<NeonShell />);
    await userEvent.click(chip());
    expect(input()).toHaveValue("willpower ");
    expect(preview()).toHaveTextContent("Nothing to re-roll yet");
  });

  it("keeps numbers with Dice Symbols on", async () => {
    localStorage.setItem("kk.diceSymbols", "on");
    await rolled();
    await userEvent.type(input(), "willpower");
    expect([...preview().querySelectorAll(".t")].map((t) => t.firstChild!.textContent)).toEqual(["8", "6", "1", "4", "2"]);
    expect(preview().querySelector("[data-face], .tv")).toBeNull();
  });

  it("shows the Willpower dice, not the roll that was just flashed", async () => {
    await rolled();
    await userEvent.click(screen.getByRole("button", { name: "(dex, stealth)" }));
    expect(preview()).toHaveTextContent("Rolling");
    await userEvent.click(chip());
    expect(preview()).toHaveTextContent("About to roll");
    expect(preview()).toHaveTextContent("Rerolling");
  });

  it("is hidden while unlocked", async () => {
    await rolled();
    await userEvent.type(input(), "willpower");
    await userEvent.click(screen.getByRole("button", { name: "More" }));
    await userEvent.click(screen.getByRole("button", { name: "Lock editing" }));
    expect(preview()).not.toHaveClass("on");
    expect(preview()).toBeEmptyDOMElement();
  });
});
