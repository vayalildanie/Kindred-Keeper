import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
const panel = () => screen.getByRole("complementary", { name: "Roll results" });
const core = () => screen.getByRole("region", { name: "Latest receipts" });
/** Full receipts shown in a list. */
const full = (root: HTMLElement) => [...root.querySelectorAll("article.rc")];
/** One-line receipts that can be tapped, by the command typed. */
const minis = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>("button.mini-b")];
function mini(root: HTMLElement, typed: string): HTMLButtonElement {
  const found = minis(root).find((b) => b.querySelector(".mi")?.textContent === typed);
  if (!found) throw new Error(`no tappable receipt line for "${typed}"`);
  return found;
}
const focusedNo = (root: HTMLElement) => full(root).map((a) => a.querySelector(".rc-top span:last-child")?.textContent?.slice(0, 7));

async function threeRolls() {
  render(<NeonShell />);
  await type("(3)");
  await type("(4)");
  await type("(5)");
}

describe("receipt focus", () => {
  it("shows only the newest receipt in full; the rest are tappable lines", async () => {
    await threeRolls();
    expect(focusedNo(panel())).toEqual(["No.0003"]);
    expect(minis(panel())).toHaveLength(2);
    for (const b of minis(panel())) expect(b).toHaveAttribute("aria-expanded", "false");
    expect(within(panel()).queryByRole("heading", { name: "Earlier" })).toBeNull();
  });

  it("tapping an earlier line focuses it, and only it", async () => {
    await threeRolls();
    await userEvent.click(mini(panel(), "(3)"));
    expect(focusedNo(panel())).toEqual(["No.0001"]);
    expect(mini(panel(), "(5)")).toBeDefined();
    expect(minis(panel())).toHaveLength(2);
  });

  it("tapping the focused receipt's heading dismisses it, leaving no receipt in focus", async () => {
    await threeRolls();
    const heading = within(panel()).getByRole("button", { name: /No\.0003/ });
    expect(heading).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(heading);
    expect(full(panel())).toHaveLength(0);
    expect(minis(panel())).toHaveLength(3);
  });

  it("a new command takes the focus", async () => {
    await threeRolls();
    await userEvent.click(mini(panel(), "(3)"));
    await type("(6)");
    expect(focusedNo(panel())).toEqual(["No.0004"]);
  });

  it("after undo the newest remaining entry is in focus (Review Focus 1)", async () => {
    await threeRolls();
    await type("undo");
    expect(full(panel())).toHaveLength(1);
    expect(panel().querySelector(".rlist > article.rc, .rlist > .mini-b")!.matches("article.rc")).toBe(true);
  });

  it("clear while an old receipt is focused, then a roll: the roll is in focus (Review Focus 2)", async () => {
    await threeRolls();
    await userEvent.click(mini(panel(), "(3)"));
    await type("clear");
    await type("(4)");
    expect(full(panel())).toHaveLength(1);
    expect(minis(panel())).toHaveLength(0);
  });

  it("the phone block on Core shares the focus and shows at most 4 entries", async () => {
    render(<NeonShell />);
    for (const n of ["(2)", "(3)", "(4)", "(5)", "(6)"]) await type(n);
    expect(full(core()).length + minis(core()).length).toBe(4);
    await userEvent.click(mini(core(), "(4)"));
    expect(focusedNo(core())).toEqual(["No.0003"]);
    expect(focusedNo(panel())).toEqual(["No.0003"]);
  });

  it("Up in the command line still recalls the last command", async () => {
    await threeRolls();
    await userEvent.type(input(), "{ArrowUp}");
    expect(input()).toHaveValue("(5)");
  });
});

describe("receipt focus from the keyboard (final review I1)", () => {
  it("Enter on a line moves keyboard focus to the opened receipt's heading, and back to the line on dismiss", async () => {
    await threeRolls();
    mini(panel(), "(3)").focus();
    await userEvent.keyboard("{Enter}");
    expect(focusedNo(panel())).toEqual(["No.0001"]);
    expect(document.activeElement).toBe(within(panel()).getByRole("button", { name: /No\.0001/ }));
    await userEvent.keyboard("{Enter}");
    expect(full(panel())).toHaveLength(0);
    expect(document.activeElement).toBe(mini(panel(), "(3)"));
  });

  it("a new roll does not pull keyboard focus away from the command line", async () => {
    await threeRolls();
    expect(document.activeElement).toBe(input());
  });
});
