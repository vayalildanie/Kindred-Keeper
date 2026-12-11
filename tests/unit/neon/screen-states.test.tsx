import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

// 1.05: commands run only while locked; while spending, receipts are put away and the clan is fixed.
beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});

const nav = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const input = () => screen.queryByRole("textbox", { name: "Command line for rolls and commands" });
const panel = () => screen.getByRole("complementary", { name: "Roll results" });
const unlock = async () => {
  await nav("More");
  await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing", pressed: true }));
};

describe("unlocked (1.05)", () => {
  it("the command line is replaced by the Lock line, and its button locks", async () => {
    localStorage.setItem("kk.locked", "0");
    render(<NeonShell />);
    expect(input()).toBeNull();
    expect(screen.getByText("Unlocked for editing. Lock to roll.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Quick rolls" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(input()).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Quick rolls" })).toBeInTheDocument();
  });

  it("tapping a trait name adds nothing to a roll; once locked it does", async () => {
    render(<NeonShell />);
    await unlock();
    await nav("Core");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Strength" }));
    await userEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(input()).toHaveValue("");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Strength" }));
    expect(input()).toHaveValue("(strength)");
  });
});

describe("a new character (1.05)", () => {
  it("starts locked, even when the device was last unlocked", async () => {
    localStorage.setItem("kk.locked", "0");
    render(<NeonShell />);
    await nav("More");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "New character" }));
    expect(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" })).toHaveAttribute("aria-pressed", "true");
    expect(input()).toBeInTheDocument();
  });
});

describe("spending (1.05)", () => {
  it("Story's clan chooser is disabled and says why", async () => {
    localStorage.setItem("kk.locked", "0");
    render(<NeonShell />);
    await nav("Advance");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" }));
    await nav("Story");
    const main = screen.getByRole("main");
    expect(within(main).getByRole("combobox", { name: "Clan" })).toBeDisabled();
    expect(main).toHaveTextContent("Finish spending experience to change the clan.");
    expect(within(main).queryByRole("combobox", { name: "Predator Type" })).toBeNull();
    for (const label of ["Concept", "Sire", "Ambition", "Desire"]) {
      expect(within(main).queryByRole("textbox", { name: label })).toBeNull();
    }
  });

  it("locked Story keeps Concept, Sire, Ambition, Desire read-only while Notes stay editable", async () => {
    render(<NeonShell />);
    await nav("Story");
    const main = screen.getByRole("main");
    expect(within(main).getByRole("textbox", { name: "Notes" })).toBeEnabled();
    expect(within(main).queryByRole("combobox", { name: "Predator Type" })).toBeNull();
    for (const label of ["Concept", "Sire", "Ambition", "Desire"]) {
      expect(within(main).queryByRole("textbox", { name: label })).toBeNull();
    }
  });

  it("no receipts on any page; after spending they return as they were, newest open", async () => {
    render(<NeonShell />);
    await userEvent.type(input()!, "(3){Enter}");
    await userEvent.type(input()!, "(4){Enter}");
    expect(panel().querySelectorAll("article.rc")).toHaveLength(1);
    await unlock();
    await nav("Advance");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" }));
    expect(panel().querySelectorAll(".rc, .mini-b")).toHaveLength(0);
    await nav("Core");
    expect(screen.getByRole("region", { name: "Latest receipts" }).querySelectorAll(".rc, .mini-b")).toHaveLength(0);
    await nav("Advance");
    expect(screen.queryByRole("button", { name: /Show receipts/ })).toBeNull();
    expect(localStorage.getItem("kk.receipts")).toBeNull();
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" }));
    const open = panel().querySelectorAll("article.rc");
    expect(open).toHaveLength(1);
    expect(panel().querySelectorAll(".rc, .mini-b").length).toBeGreaterThanOrEqual(2);
  });
});
