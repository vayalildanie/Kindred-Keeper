import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

// The owner keeps adding to the real list, so these tests bring their own.
vi.mock("@/lib/specialties/data", () => ({
  SPECIALTIES_YAML: "craft:\n  - Carving\n  - Sewing\nacademics:\n  - History (specific field or period)\n  - Research\nstealth:\nperformance:\n  - Singing\n",
}));

let key: string;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("kk.locked", "0");
  key = seedMarguerite();
});

const page = () => screen.getByRole("main");
const skill = (name: string) => within(page()).getAllByRole("button", { name: new RegExp(`^${name}`) }).find((b) => b.classList.contains("tn"))!;
const dialog = () => screen.getByRole("dialog");
const press = (name: string) => userEvent.click(within(dialog()).getByRole("button", { name }));
const box = () => within(dialog()).getByRole<HTMLInputElement>("textbox", { name: "Your own specialty" });

async function open(name: string) {
  render(<NeonShell />);
  await userEvent.dblClick(skill(name));
  return dialog();
}

const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
async function openSpending(name: string) {
  render(<NeonShell />);
  await go("Advance");
  await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
  await go("Core");
  await userEvent.dblClick(skill(name));
  return dialog();
}

describe("the specialties pop-up on Core (1.13)", () => {
  it("a double-click opens it, with its three parts", async () => {
    const d = await open("Craft");
    expect(d).toHaveAccessibleName("Craft specialties");
    expect(within(d).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Craft specialties", "Yours", "Suggested", "Your own"]);
    expect(d).toHaveTextContent("None yet.");
    expect(d).toHaveTextContent("0 of 5. Craft isn't limited by its dots.");
  });

  it("the skill's name says so", () => {
    render(<NeonShell />);
    expect(skill("Craft")).toHaveAttribute("title", "Double-click or hold to edit specialties");
    expect(skill("Craft")).toHaveAttribute("aria-haspopup", "dialog");
    expect(skill("Craft")).toHaveClass("edit");
    expect(skill("Strength")).not.toHaveClass("edit");
  });

  it("locked, two clicks add the skill twice, as before", async () => {
    localStorage.setItem("kk.locked", "1");
    render(<NeonShell />);
    await userEvent.dblClick(skill("Craft"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Command line for rolls and commands" })).toHaveValue("(craft, craft)");
  });

  it("while spending, a double-click opens it too (1.14)", async () => {
    await openSpending("Craft");
    expect(page()).toHaveTextContent("Double-click or hold a skill to edit its specialties.");
    expect(dialog()).toHaveAccessibleName("Craft specialties");
  });

  it("a suggestion is saved, moves to Yours and keeps the dialog open; Remove puts it back", async () => {
    await open("Craft");
    await press("Sewing");
    expect(loadText(key)).toContain("  craft: [Sewing]\n");
    expect(within(dialog()).queryByRole("button", { name: "Sewing" })).toBeNull();
    expect(within(dialog()).getByRole("listitem")).toHaveTextContent("Sewing");
    expect(skill("Craft")).toHaveTextContent("Sewing");
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    await press("Remove Sewing");
    expect(within(dialog()).getByRole("button", { name: "Sewing" })).toBeInTheDocument();
    expect(loadText(key)).not.toContain("craft: [");
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
  });

  it("a typed one is saved with Enter and the box empties; a repeat or only spaces saves nothing", async () => {
    await open("Performance");
    await userEvent.type(box(), "Burlesque{Enter}");
    expect(loadText(key)).toContain("  performance: [Singing, Burlesque]\n");
    expect(box()).toHaveValue("");
    const saved = loadText(key);
    await userEvent.type(box(), "burlesque{Enter}");
    await userEvent.clear(box());
    await userEvent.type(box(), "   {Enter}");
    expect(loadText(key)).toBe(saved);
  });

  it("an entry to finish goes in the box, with the cursor at the end", async () => {
    await open("Academics");
    const before = loadText(key);
    await press("History (specific field or period)");
    expect(loadText(key)).toBe(before);
    expect(box()).toHaveValue("History: ");
    expect(box()).toHaveFocus();
    expect(box().selectionStart).toBe(9);
    await userEvent.type(box(), "Rome{Enter}");
    expect(within(dialog()).getByRole("listitem")).toHaveTextContent("History: Rome");
  });

  it("says when there's nothing to suggest", async () => {
    await open("Stealth");
    expect(dialog()).toHaveTextContent("No suggestions for Stealth yet. Type your own below.");
    await press("Close");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.dblClick(skill("Performance"));
    expect(dialog()).toHaveTextContent("You have them all. Type your own below.");
  });

  it("Escape closes it and goes back to the skill", async () => {
    await open("Craft");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(skill("Craft")).toHaveFocus();
  });

  it("an add the file can't take keeps what was typed", async () => {
    localStorage.removeItem("kk.sheet.index");
    key = seedMarguerite(MARGUERITE.replace("  performance: [Singing]\n", "  performance: [Singing]\n  craft: {}\n"));
    const before = loadText(key);
    await open("Craft");
    await userEvent.type(box(), "Glass");
    await press("Add");
    expect(loadText(key)).toBe(before);
    expect(box()).toHaveValue("Glass");
  });
});

describe("limits and prices in the pop-up (1.14)", () => {
  const add = (name: string) => userEvent.type(box(), `${name}{Enter}`);
  const button = (name: string) => within(dialog()).getByRole("button", { name });
  const rich = () => {
    localStorage.removeItem("kk.sheet.index");
    key = seedMarguerite(MARGUERITE.replace("earned: 15, spent: 15", "earned: 45, spent: 15").replace("  academics: 1\n", "  academics: 2\n"));
  };

  it("counts, and at the limit only Remove works", async () => {
    await open("Stealth");
    await add("Crowds");
    expect(dialog()).toHaveTextContent("1 of 2. One specialty per dot.");
    expect(within(dialog()).queryByRole("status")).toBeNull();
    await add("Woods");
    expect(dialog()).toHaveTextContent("2 of 2. Stealth holds one specialty per dot; raise it to add another.");
    expect(box()).toBeDisabled();
    expect(button("Add")).toBeDisabled();
    expect(button("Remove Woods")).toBeEnabled();
    await press("Remove Woods");
    expect(box()).toBeEnabled();
  });

  it("suggestions are off at the limit", async () => {
    await open("Academics");
    await press("Research");
    expect(button("History (specific field or period)")).toBeDisabled();
  });

  it("a skill without a dot holds none; Craft holds five", async () => {
    await open("Drive");
    await press("Close");
    await userEvent.click(within(page()).getByRole("button", { name: "Drive 1, tap to lower" }));
    await userEvent.dblClick(skill("Drive"));
    expect(dialog()).toHaveTextContent("Drive has no dots yet, so it can't hold a specialty.");
    expect(box()).toBeDisabled();
    await press("Close");
    await userEvent.dblClick(skill("Craft"));
    await add("Glass");
    expect(dialog()).toHaveTextContent("1 of 5. Craft isn't limited by its dots.");
  });

  it("spending: what the next one costs and what's left, gone at the limit", async () => {
    rich();
    await openSpending("Academics");
    const price = () => within(dialog()).getByRole("status").textContent;
    expect(price()).toBe("The first Academics specialty is free · 30 XP left");
    await press("Research");
    expect(price()).toBe("The next one costs 3 XP · 30 XP left");
    await add("Law");
    expect(within(dialog()).queryByRole("status")).toBeNull();
    expect(screen.getByRole("banner")).toHaveTextContent("Spending XP · 27 left");
  });

  it("spending more than there is goes ahead and says so", async () => {
    await openSpending("Stealth");
    await add("Crowds");
    expect(within(dialog()).getByRole("status")).toHaveTextContent("The next one costs 3 XP · 3 XP over");
  });
});
