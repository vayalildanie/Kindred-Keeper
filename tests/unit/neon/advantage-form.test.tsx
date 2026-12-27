import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { createSheet, loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

let key: string;
beforeEach(() => {
  localStorage.clear();
  setLocked(false);
  // 24 earned, 15 spent: 9 left.
  key = seedMarguerite(MARGUERITE.replace("earned: 15, spent: 15", "earned: 24, spent: 15"));
});

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const card = (name: "Advantages" | "Flaws") => within(page()).getByRole("region", { name });
const press = (where: "Advantages" | "Flaws", name: string) => userEvent.click(within(card(where)).getByRole("button", { name }));
const field = (where: "Advantages" | "Flaws", name: string) => within(card(where)).getByRole("textbox", { name });
const NOTE = "Note (optional)";

async function story({ spending = false } = {}) {
  render(<NeonShell />);
  if (spending) {
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
  }
  await go("Story");
}

describe("adding advantages and flaws on Story (1.13)", () => {
  it("locked there are no add buttons; unlocked and spending there are", async () => {
    setLocked(true);
    await story();
    const add = () => within(page()).queryAllByRole("button", { name: /^Add an? (advantage|flaw)$/ }).map((b) => b.textContent);
    expect(add()).toEqual([]);
    expect(card("Advantages")).toHaveClass("file");
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: "Lock editing" }));
    await go("Story");
    expect(add()).toEqual(["Add an advantage", "Add a flaw"]);
    expect(card("Flaws")).not.toHaveClass("file");
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await go("Story");
    expect(add()).toEqual(["Add an advantage", "Add a flaw"]);
  });

  it("adds a background, with dots and a note, for free in ordinary editing", async () => {
    await story();
    await press("Advantages", "Add an advantage");
    expect(field("Advantages", "Name")).toHaveFocus();
    expect(within(card("Advantages")).getByRole("group", { name: "Dots: 1 of 5" })).toBeInTheDocument();
    await press("Advantages", "Dots 1, tap to lower");
    expect(within(card("Advantages")).getByRole("group", { name: "Dots: 1 of 5" })).toBeInTheDocument();
    await userEvent.selectOptions(within(card("Advantages")).getByRole("combobox", { name: "Type" }), "Background");
    await userEvent.type(field("Advantages", "Name"), "Haven");
    await press("Advantages", "Set Dots to 2");
    await userEvent.type(field("Advantages", NOTE), "Loft");
    expect(card("Advantages")).not.toHaveTextContent("XP");
    await press("Advantages", "Add");
    expect(loadText(key)).toContain("  Haven: { dots: 2, note: Loft }\n");
    expect(loadText(key)).toContain("spent: 15");
    expect(within(card("Advantages")).queryByRole("textbox")).toBeNull();
    expect(within(card("Advantages")).getByRole("button", { name: "Remove Haven" })).toBeInTheDocument();
  });

  it("a first loresheet brings its heading; the flaw form has no Type and doesn't mention XP", async () => {
    await story();
    expect(within(card("Advantages")).queryByRole("heading", { name: "Loresheets" })).toBeNull();
    await press("Advantages", "Add an advantage");
    await userEvent.selectOptions(within(card("Advantages")).getByRole("combobox", { name: "Type" }), "Loresheet");
    await userEvent.type(field("Advantages", "Name"), "Week of Nightmares{Enter}");
    expect(within(card("Advantages")).getByRole("heading", { name: "Loresheets" })).toBeInTheDocument();
    await press("Flaws", "Add a flaw");
    expect(within(card("Flaws")).queryByRole("combobox")).toBeNull();
    expect(card("Flaws")).not.toHaveTextContent("XP");
  });

  it("no name saves nothing; a name that's there is refused in words and keeps the text", async () => {
    await story();
    const before = loadText(key);
    await press("Advantages", "Add an advantage");
    await press("Advantages", "Add");
    expect(field("Advantages", "Name")).toHaveFocus();
    await userEvent.selectOptions(within(card("Advantages")).getByRole("combobox", { name: "Type" }), "Background");
    await userEvent.type(field("Advantages", "Name"), "herd");
    expect(card("Advantages")).not.toHaveTextContent("already on your sheet");
    await press("Advantages", "Add");
    expect(within(card("Advantages")).getByRole("alert")).toHaveTextContent("herd is already on your sheet.");
    expect(field("Advantages", "Name")).toHaveValue("herd");
    expect(loadText(key)).toBe(before);
    await userEvent.type(field("Advantages", "Name"), " (street)");
    expect(within(card("Advantages")).queryByRole("alert")).toBeNull();
  });

  it("spending: the price shows first, overspending is allowed, and Advance lists what was added", async () => {
    await story({ spending: true });
    await press("Advantages", "Add an advantage");
    await userEvent.selectOptions(within(card("Advantages")).getByRole("combobox", { name: "Type" }), "Background");
    await userEvent.type(field("Advantages", "Name"), "Haven");
    await press("Advantages", "Set Dots to 4");
    expect(within(card("Advantages")).getByRole("status")).toHaveTextContent("Costs 12 XP · 3 over after");
    await press("Advantages", "Set Dots to 2");
    expect(within(card("Advantages")).getByRole("status")).toHaveTextContent("Costs 6 XP · 3 left after");
    await press("Flaws", "Add a flaw");
    expect(within(card("Flaws")).getByRole("status")).toHaveTextContent("Flaws cost no XP and give none back.");
    await userEvent.type(field("Flaws", "Name"), "Enemy (the Sheriff)");
    await press("Flaws", "Add");

    // The other form's text is untouched.
    expect(field("Advantages", "Name")).toHaveValue("Haven");
    expect(within(card("Advantages")).getByRole("group", { name: "Dots: 2 of 5" })).toBeInTheDocument();
    await press("Advantages", "Add");

    expect(screen.getByRole("banner")).toHaveTextContent("Spending XP · 3 left");
    expect(card("Advantages")).toHaveTextContent("bought with XP");
    expect(card("Advantages")).toHaveTextContent("6 of 7 pts");
    expect(card("Flaws")).toHaveTextContent("gained in play");
    expect(card("Flaws")).toHaveTextContent("2 of 2 pts");
    await go("Advance");
    const session = within(page()).getByRole("region", { name: "This session" });
    expect(within(session).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Haven 0 → 2 · 6 XP", "Flaw: Enemy (the Sheriff) 0 → 1 · 0 XP"]);
    expect(session).toHaveTextContent("Total 6 XP");
  });

  it("an add the file can't take keeps the form and its text, and says so", async () => {
    localStorage.clear();
    setLocked(false);
    key = seedMarguerite(MARGUERITE.replace(/^merits:\n(?: .*\n)+/m, "merits:\n  - Beautiful\n"));
    const before = loadText(key);
    await story();
    await press("Advantages", "Add an advantage");
    await userEvent.type(field("Advantages", "Name"), "Iron Gullet");
    await press("Advantages", "Add");
    expect(loadText(key)).toBe(before);
    expect(field("Advantages", "Name")).toHaveValue("Iron Gullet");
    expect(screen.getByText(/^Can't change/)).toBeInTheDocument();
  });

  it("overspending goes ahead", async () => {
    await story({ spending: true });
    await press("Advantages", "Add an advantage");
    await userEvent.type(field("Advantages", "Name"), "Haven");
    await press("Advantages", "Set Dots to 4");
    await press("Advantages", "Add");
    expect(screen.getByRole("banner")).toHaveTextContent("Spending XP · 3 over");
  });

  it("half-typed text outlives a lock; Cancel and another character forget it", async () => {
    createSheet(MARGUERITE.replace("Marguerite Vale", "Other One").replace("kk-7f3a2c", "kk-000001"));
    await story();
    await press("Advantages", "Add an advantage");
    await userEvent.type(field("Advantages", "Name"), "Half");
    await press("Flaws", "Add a flaw");
    await userEvent.type(field("Flaws", "Name"), "Other half");
    await userEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(within(card("Advantages")).queryByRole("textbox")).toBeNull();
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: "Lock editing" }));
    await go("Story");
    expect(field("Advantages", "Name")).toHaveValue("Half");
    expect(field("Flaws", "Name")).toHaveValue("Other half");
    await press("Flaws", "Cancel");
    await press("Flaws", "Add a flaw");
    expect(field("Flaws", "Name")).toHaveValue("");
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: /^Other One/ }));
    await go("Story");
    expect(within(card("Advantages")).queryByRole("textbox")).toBeNull();
  });
});
