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

describe("the specialties pop-up on Core (1.13)", () => {
  it("a double-click opens it, with its three parts", async () => {
    const d = await open("Craft");
    expect(d).toHaveAccessibleName("Craft specialties");
    expect(within(d).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Craft specialties", "Yours", "Suggested", "Your own"]);
    expect(d).toHaveTextContent("None yet.");
    expect(d).toHaveTextContent("Craft has no dots yet.");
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

  it("while spending, a double-click opens nothing", async () => {
    render(<NeonShell />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Advance" }));
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Core" }));
    expect(page()).not.toHaveTextContent("Double-click");
    await userEvent.dblClick(skill("Craft"));
    expect(screen.queryByRole("dialog")).toBeNull();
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
