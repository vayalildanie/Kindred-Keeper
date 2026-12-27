import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { createSheet, loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

let key: string;
beforeEach(() => {
  localStorage.clear();
  setLocked(false);
  key = seedMarguerite();
});

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const card = () => within(page()).getByRole("region", { name: "Convictions & Touchstones" });
const press = (name: string) => userEvent.click(within(card()).getByRole("button", { name }));
const conviction = () => within(card()).getByRole("textbox", { name: "Conviction" });
const touchstone = () => within(card()).getByRole("textbox", { name: "Touchstone (optional)" });
const saved = () => {
  const r = readSheet(loadText(key)!);
  return r.ok ? r.sheet.convictions : null;
};
const THEO = { conviction: "Never hurt a fellow musician", touchstone: "Theo, my old pianist" };
const PROMISE = { conviction: "Keep every promise I make on stage", touchstone: null };

async function story() {
  render(<NeonShell />);
  await go("Story");
}

describe("Convictions & Touchstones (1.13)", () => {
  it("locked, it shows them and has no buttons", async () => {
    setLocked(true);
    await story();
    expect(card()).toHaveTextContent("Never hurt a fellow musician");
    expect(within(card()).queryAllByRole("button")).toEqual([]);
    expect(card()).toHaveClass("file");
  });

  it("adds a conviction with its touchstone", async () => {
    await story();
    expect(card()).not.toHaveClass("file");
    await press("Add a conviction");
    expect(conviction()).toHaveFocus();
    await userEvent.type(conviction(), "Never harm a child");
    await userEvent.type(touchstone(), "Ellie, my niece");
    await press("Add");
    expect(saved()).toEqual([THEO, PROMISE, { conviction: "Never harm a child", touchstone: "Ellie, my niece" }]);
    expect(within(card()).getAllByRole("listitem")[2]).toHaveTextContent("Never harm a childTouchstone: Ellie, my niece");
    expect(within(card()).queryByRole("textbox")).toBeNull();
  });

  it("while spending too, for no experience; Enter in either box adds", async () => {
    render(<NeonShell />);
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await go("Story");
    await press("Add a conviction");
    await userEvent.type(conviction(), "A{Enter}");
    await press("Add a conviction");
    expect(conviction()).toHaveValue("");
    await userEvent.type(conviction(), "B");
    await userEvent.type(touchstone(), "T{Enter}");
    expect(saved()).toEqual([THEO, PROMISE, { conviction: "A", touchstone: null }, { conviction: "B", touchstone: "T" }]);
    expect(within(card()).getAllByText("No touchstone yet")).toHaveLength(2);
    expect(loadText(key)).toContain("spent: 15");
    expect(page()).toHaveTextContent("4 convictions; characters usually have 1-3");
  });

  it("without a conviction nothing is saved and its box takes the focus", async () => {
    await story();
    await press("Add a conviction");
    await userEvent.type(touchstone(), "Ellie");
    await press("Add");
    expect(saved()).toEqual([THEO, PROMISE]);
    expect(conviction()).toHaveFocus();
    expect(touchstone()).toHaveValue("Ellie");
  });

  it("Cancel hides the form and forgets the text", async () => {
    await story();
    await press("Add a conviction");
    await userEvent.type(conviction(), "Half");
    await press("Cancel");
    expect(within(card()).queryByRole("textbox")).toBeNull();
    await press("Add a conviction");
    expect(conviction()).toHaveValue("");
  });

  it("half-typed text is still there after a lock and an unlock, and gone with another character", async () => {
    createSheet(MARGUERITE.replace("Marguerite Vale", "Other One").replace("kk-7f3a2c", "kk-000001"));
    await story();
    await press("Add a conviction");
    await userEvent.type(conviction(), "Half");
    await userEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(within(card()).queryByRole("textbox")).toBeNull();
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: "Lock editing" }));
    await go("Story");
    expect(conviction()).toHaveValue("Half");

    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: /^Other One/ }));
    await go("Story");
    expect(within(card()).queryByRole("textbox")).toBeNull();
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: /^Marguerite Vale/ }));
    await go("Story");
    expect(within(card()).queryByRole("textbox")).toBeNull();
  });

  it("Remove asks first; Cancel and Escape keep it", async () => {
    await story();
    await press("Remove Never hurt a fellow musician");
    const ask = screen.getByRole("dialog", { name: "Remove this conviction?" });
    expect(ask).toHaveTextContent("Never hurt a fellow musician");
    await userEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await press("Remove Never hurt a fellow musician");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(saved()).toEqual([THEO, PROMISE]);

    await press("Remove Never hurt a fellow musician");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    expect(saved()).toEqual([PROMISE]);
  });

  it("of two the same, it removes the one pressed", async () => {
    key = seedMarguerite(MARGUERITE.replace("  - Keep every promise I make on stage\n", "  - Never hurt a fellow musician\n").replace("kk-7f3a2c", "kk-000002"));
    await story();
    await userEvent.click(within(card()).getAllByRole("button", { name: "Remove Never hurt a fellow musician" })[1]);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    expect(saved()).toEqual([THEO]);
  });

  it("an add the file can't take keeps the form and its text", async () => {
    localStorage.clear();
    setLocked(false);
    key = seedMarguerite(MARGUERITE.replace(/^convictions:\n(?: .*\n)+/m, "convictions: [\n  A, # mine\n  B\n  ]\n"));
    const before = loadText(key);
    await story();
    await press("Add a conviction");
    await userEvent.type(conviction(), "Never lie");
    await userEvent.type(touchstone(), "Ellie");
    await press("Add");
    expect(loadText(key)).toBe(before);
    expect(conviction()).toHaveValue("Never lie");
    expect(touchstone()).toHaveValue("Ellie");
    expect(screen.getByText(/^Can't change/)).toBeInTheDocument();
  });
});
