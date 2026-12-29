import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

beforeEach(() => localStorage.clear());

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const entry = (name: string) => within(page()).queryByRole("button", { name });
const line = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const dice = () => screen.getByTestId("dice-preview").querySelectorAll("[data-testid^=die-]").length;

async function story(text = MARGUERITE, locked = true) {
  seedMarguerite(text);
  setLocked(locked);
  render(<NeonShell />);
  await go("Story");
}
const LISTS = MARGUERITE.replace("  Resources: 2", "  Resources: 2\n  Haven: 3").replace("  Enemy (Rival Singer): 1", "  Prey Exclusion (Locals): 1");

describe("advantages and flaws join the roll from Story (1.14 patch)", () => {
  it("an advantage adds, a flaw subtracts, and Story stays the page", async () => {
    await story(LISTS);
    expect(entry("Haven")).toHaveAttribute("title", "Add to the roll");
    expect(entry("Haven")).not.toHaveAttribute("aria-haspopup");
    expect(entry("Prey Exclusion (Mortals)")).toHaveAttribute("title", "Subtract from the roll");
    await userEvent.click(entry("Haven")!);
    expect(line()).toHaveValue("(haven)");
    expect(dice()).toBe(3);
    await userEvent.click(entry("Prey Exclusion (Mortals)")!);
    expect(line()).toHaveValue("(haven, prey exclusion)");
    expect(dice()).toBe(2);
    expect(screen.getByTestId("dice-preview")).toHaveTextContent("Haven 3 + Prey Exclusion (Mortals) −1");
    await userEvent.click(entry("Prey Exclusion (Locals)")!);
    expect(line()).toHaveValue("(haven, prey exclusion, -1)");
    expect(dice()).toBe(1);
    expect(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" })).toHaveAttribute("aria-current", "page");
  });

  it("a flaw alone is 1 die", async () => {
    await story();
    await userEvent.click(entry("Enemy (Rival Singer)")!);
    expect(line()).toHaveValue("(enemy)");
    expect(dice()).toBe(1);
  });

  it("a name that already means something else is plain text", async () => {
    await story(MARGUERITE.replace("  Beautiful: 2", "  Occult: 2"));
    expect(entry("Occult")).toBeNull();
    expect(within(page()).getByRole("region", { name: "Advantages" })).toHaveTextContent("Occult");
  });

  it("while spending, a name still opens its pop-up and says so", async () => {
    await story(MARGUERITE, false);
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await go("Story");
    expect(entry("Resources")).toHaveAttribute("title", "Double-click or hold to edit");
    expect(entry("Resources")).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("the help says what a tap does", async () => {
    await story();
    expect(page()).toHaveTextContent(
      "Notes save as you type. Tap an advantage to add its dots to the roll, or a flaw to subtract them. Unlock editing to change character details.",
    );
  });
});
