import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

// Marguerite: Blood Potency 1 (Blood Surge +2), Hunger 2, Dexterity 3, Stealth 2, Charisma 4, Performance 3, Persuasion 3.
beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Command line for rolls and commands" });
const preview = () => screen.getByTestId("dice-preview");
const log = () => screen.getByRole("complementary", { name: "Roll results" });
const quickRolls = () => screen.getByRole("group", { name: "Quick rolls" });

const dice = (face: number) =>
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = face - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);

describe("CommandBar auto-pairing, live skill expansion, and Tab completion (v1.07)", () => {
  it("auto-pairs ( to () with cursor inside and previews (dex) without difficulty", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(");
    expect(input()).toHaveValue("()");
    expect(input().selectionStart).toBe(1);
    expect(input().selectionEnd).toBe(1);

    await userEvent.keyboard("dex");
    expect(input()).toHaveValue("(dex)");
    expect(input().selectionStart).toBe(4);
    expect(preview()).toHaveClass("on");
    expect(preview()).toHaveTextContent("3 dice");
    expect(preview()).not.toHaveTextContent("diff");
  });

  it("wraps a selected range in () when typing ( and places cursor after )", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "dex");
    input().setSelectionRange(0, 3);
    fireEvent.keyDown(input(), { key: "(" });
    expect(input()).toHaveValue("(dex)");
    expect(input().selectionStart).toBe(5);
    expect(input().selectionEnd).toBe(5);
  });

  it("removes both parens on Backspace inside empty ()", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(");
    expect(input()).toHaveValue("()");
    await userEvent.keyboard("{Backspace}");
    expect(input()).toHaveValue("");
    expect(input().selectionStart).toBe(0);
  });

  it("expands skill prefix and steps over closing ) without doubling ), and steps over ) when already complete", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, ste");
    expect(input()).toHaveValue("(dex, ste)");
    expect(input().selectionStart).toBe(9);

    await userEvent.keyboard(")");
    expect(input()).toHaveValue("(dex, stealth)");
    expect(input().selectionStart).toBe(14);

    await userEvent.keyboard(" diff 2");
    expect(input()).toHaveValue("(dex, stealth) diff 2");

    // Also verify step-over when value does not change (skill already expanded)
    await userEvent.clear(input());
    await userEvent.type(input(), "(dex, stealth");
    expect(input()).toHaveValue("(dex, stealth)");
    expect(input().selectionStart).toBe(13);

    await userEvent.keyboard(") diff 2");
    expect(input()).toHaveValue("(dex, stealth) diff 2");
  });

  it("auto-expands skills on comma, ), and Space while leaving 3-letter attributes and Disciplines untouched", async () => {
    render(<NeonShell />);

    await userEvent.type(input(), "(dex, ath)");
    expect(input()).toHaveValue("(dex, athletics)");

    await userEvent.clear(input());
    await userEvent.type(input(), "(cha, perf, -1)");
    expect(input()).toHaveValue("(cha, performance, -1)");

    await userEvent.clear(input());
    await userEvent.type(input(), "(str, inti)");
    expect(input()).toHaveValue("(str, intimidation)");

    await userEvent.clear(input());
    await userEvent.type(input(), "(cha, dominate)");
    expect(input()).toHaveValue("(cha, dominate)");

    await userEvent.clear(input());
    await userEvent.type(input(), "(cha, dom)");
    expect(input()).toHaveValue("(cha, dom)");
  });

  it("expands 'ani ' to 'animal ken ' on Space, but leaves 'animal ' alone so 'ken)' yields '(cha, animal ken)' (Review Focus 1)", async () => {
    render(<NeonShell />);

    await userEvent.type(input(), "(cha, ani ");
    expect(input()).toHaveValue("(cha, animal ken )");
    expect(input().selectionStart).toBe(17);

    await userEvent.clear(input());
    await userEvent.type(input(), "(cha, animal ");
    expect(input()).toHaveValue("(cha, animal )");
    expect(input().selectionStart).toBe(13);

    await userEvent.keyboard("ken)");
    expect(input()).toHaveValue("(cha, animal ken)");
    expect(input().selectionStart).toBe(17);
  });

  it("auto-pairs ( and expands skills in chained ; segments (Review Focus 5)", async () => {
    render(<NeonShell />);

    await userEvent.type(input(), "bs; (");
    expect(input()).toHaveValue("bs; ()");
    expect(input().selectionStart).toBe(5);

    await userEvent.keyboard("dex, ste)");
    expect(input()).toHaveValue("bs; (dex, stealth)");
    expect(input().selectionStart).toBe(18);
  });

  it("completes at cursor on Tab inside () and after )", async () => {
    render(<NeonShell />);

    await userEvent.type(input(), "(dex, stea{Tab}");
    expect(input()).toHaveValue("(dex, stealth)");
    expect(input().selectionStart).toBe(13);

    await userEvent.keyboard(") sp{Tab}");
    expect(input()).toHaveValue("(dex, stealth) specialty");
    expect(input().selectionStart).toBe(24);
  });

  it("handles mobile IME single-char onChange insertions without keyDown", async () => {
    render(<NeonShell />);

    fireEvent.change(input(), { target: { value: "(", selectionStart: 1 } });
    expect(input()).toHaveValue("()");
    expect(input().selectionStart).toBe(1);

    await userEvent.clear(input());
    await userEvent.type(input(), "(dex, ste");
    expect(input()).toHaveValue("(dex, ste)");

    // Mobile virtual keyboard inserts "," at index 9 without keyDown
    fireEvent.change(input(), { target: { value: "(dex, ste,)", selectionStart: 10 } });
    expect(input()).toHaveValue("(dex, stealth,)");
    expect(input().selectionStart).toBe(14);

    // Mobile virtual keyboard inserts ")" at index 9 before closing ")" without keyDown
    await userEvent.clear(input());
    await userEvent.type(input(), "(dex, ste");
    fireEvent.change(input(), { target: { value: "(dex, ste))", selectionStart: 10 } });
    expect(input()).toHaveValue("(dex, stealth)");
    expect(input().selectionStart).toBe(14);

    // Mobile virtual keyboard inserts " " after "ani" without keyDown
    await userEvent.clear(input());
    await userEvent.type(input(), "(cha, ani");
    fireEvent.change(input(), { target: { value: "(cha, ani )", selectionStart: 10 } });
    expect(input()).toHaveValue("(cha, animal ken )");
    expect(input().selectionStart).toBe(17);
  });
});

describe("CommandBar hints, Blood Surge & Redo chips, and DicePreview surge copy (v1.07)", () => {
  it("updates command bar placeholder, palette hint, and sidebar hint to v1.07 syntax", () => {
    render(<NeonShell />);
    expect(input()).toHaveAttribute("placeholder", "try: (dex, stealth) diff 3 · bs · rouse · help");
    expect(document.querySelector(".pal-h")).toHaveTextContent("try: (dex, stealth) diff 3 · bs · rouse · help");
    expect(log().querySelector(".hint")).toHaveTextContent("try: (dex, stealth) diff 3 · bs · rouse · help");
  });

  it("includes Blood Surge, Redo, and parenthesized quick-roll chips in the popup", async () => {
    dice(8);
    render(<NeonShell />);

    const bsChip = within(quickRolls()).getByRole("button", { name: "Blood Surge" });
    const redoChip = within(quickRolls()).getByRole("button", { name: "redo" });
    expect(bsChip).toHaveClass("hot");
    expect(redoChip).toBeInTheDocument();
    expect(within(quickRolls()).getByRole("button", { name: "(dex, stealth)" })).toBeInTheDocument();

    await userEvent.click(bsChip);
    expect(log()).toHaveTextContent("Blood Surge: rolled 8. Hunger holds at 2. +2 dice on your next roll");

    await userEvent.click(within(quickRolls()).getByRole("button", { name: "undo" }));
    expect(log()).toHaveTextContent("Undid bs");

    await userEvent.click(redoChip);
    expect(log()).toHaveTextContent("Redid bs · Blood Surge +2 waits again");
  });

  it("shows the chips in the v1.11 order: four lit play chips and three fixed pools, a spacer, then lowercase housekeeping", () => {
    render(<NeonShell />);
    const group = quickRolls();
    const names = within(group).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual([
      "Diff", "Blood Surge", "Willpower", "Rouse", "(dex, stealth)", "(int, investigation)", "(cha, persuasion)",
      "reroll", "undo", "redo", "clear", "help",
    ]);
    for (const n of ["Diff", "Blood Surge", "Willpower", "Rouse"]) {
      expect(within(group).getByRole("button", { name: n })).toHaveClass("hot");
    }
    for (const n of ["(dex, stealth)", "reroll", "undo", "redo", "clear", "help"]) {
      expect(within(group).getByRole("button", { name: n })).not.toHaveClass("hot");
    }
    const gaps = group.querySelectorAll(".chip-gap");
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toHaveAttribute("aria-hidden", "true");
    expect(gaps[0].nextElementSibling).toHaveTextContent("reroll");
    expect(within(group).queryByRole("button", { name: "(man, subterfuge)" })).toBeNull();
    expect(within(group).queryByRole("button", { name: "(res, occult)" })).toBeNull();
  });

  it("the clear chip hides the receipts", async () => {
    render(<NeonShell />);
    await userEvent.click(within(quickRolls()).getByRole("button", { name: "help" }));
    expect(log()).toHaveTextContent("help · ?");
    await userEvent.click(within(quickRolls()).getByRole("button", { name: "clear" }));
    expect(log()).not.toHaveTextContent("help · ?");
  });

  it("shows inline Rouse warning in DicePreview for '(dex, stealth) bs' and plain 'Blood Surge +2' after standalone bs", async () => {
    dice(8);
    render(<NeonShell />);

    await userEvent.type(input(), "(dex, stealth) bs");
    expect(preview()).toHaveClass("on");
    expect(within(preview()).getByRole("img")).toHaveAccessibleName(
      "5 normal dice, 2 of them Blood Surge, and 2 Hunger dice",
    );
    expect(preview()).toHaveTextContent("Blood Surge +2 (rolls 1 Rouse check first — Hunger may rise by 1)");

    await userEvent.clear(input());
    await userEvent.type(input(), "bs{Enter}");
    await userEvent.type(input(), "(dex, stealth)");
    expect(preview()).toHaveClass("on");
    expect(preview()).toHaveTextContent("Blood Surge +2");
    expect(preview()).not.toHaveTextContent("rolls 1 Rouse check first");
  });
});

describe("the Diff chip (v1.11)", () => {
  const selected = () => input().value.slice(input().selectionStart!, input().selectionEnd!);
  const diffChip = () => within(quickRolls()).getByRole("button", { name: "Diff" });
  const tap = (name: string) => userEvent.click(screen.getByRole("button", { name }));

  it("on an empty line it previews, then takes traits and a typed number", async () => {
    render(<NeonShell />);
    await userEvent.click(diffChip());
    expect(input()).toHaveValue("() diff 1");
    expect(input()).toHaveFocus();
    expect(selected()).toBe("1");
    expect(preview()).toHaveClass("on");
    expect(preview()).toHaveTextContent("0 dice · diff 1");
    expect(preview()).toHaveTextContent("Tap a skill or attribute to add it to the roll.");
    await tap("Stealth");
    await tap("Dexterity");
    expect(input()).toHaveValue("(stealth, dexterity) diff 1");
    expect(selected()).toBe("1");
    await userEvent.keyboard("3");
    expect(input()).toHaveValue("(stealth, dexterity) diff 3");
    expect(preview()).toHaveTextContent("5 dice · diff 3");
  });

  it("raises the number, and never runs the command", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth)");
    await userEvent.click(diffChip());
    await userEvent.click(diffChip());
    expect(input()).toHaveValue("(dex, stealth) diff 2");
    expect(log()).toHaveTextContent("No receipts yet.");
  });

  it("is dimmed beside a command that isn't a roll, and keeps the line focused", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "rouse");
    expect(diffChip()).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(diffChip());
    expect(input()).toHaveValue("rouse");
    expect(input()).toHaveFocus();
  });

  it("hides the preview while unlocked, when tapping a trait can't add to a roll", async () => {
    render(<NeonShell />);
    await userEvent.click(diffChip());
    expect(preview()).toHaveClass("on");
    await tap("More");
    await tap("Lock editing");
    expect(screen.queryByRole("textbox", { name: "Command line for rolls and commands" })).toBeNull();
    expect(preview()).not.toHaveClass("on");
    expect(preview()).not.toHaveTextContent("Tap a skill or attribute");
  });

  it("running () diff 1 is refused", async () => {
    render(<NeonShell />);
    await userEvent.click(diffChip());
    await userEvent.keyboard("{Enter}");
    expect(log()).toHaveTextContent("Nothing to roll");
  });
});

describe("a half-typed diff and an edited earlier command (v1.12)", () => {
  const diffChip = () => within(quickRolls()).getByRole("button", { name: "Diff" });

  it("Tab on a half-typed di writes the number, ready to type over", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) di{Tab}");
    expect(input()).toHaveValue("(dex, stealth) diff 1");
    expect(input()).toHaveFocus();
    await userEvent.keyboard("3");
    expect(input()).toHaveValue("(dex, stealth) diff 3");
  });

  it("Diff finishes a half-typed di, ready to type over", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) di");
    await userEvent.click(diffChip());
    expect(input()).toHaveValue("(dex, stealth) diff 1");
    await userEvent.keyboard("4");
    expect(input()).toHaveValue("(dex, stealth) diff 4");
  });

  it.each<[string, () => HTMLElement, string]>([
    ["Diff", diffChip, "(dex, stealth) diff 3"],
    ["tapping Strength", () => screen.getAllByRole("button", { name: /^Strength/ })[0], "(dex, stealth, strength) diff 2"],
  ])("↑ then %s: the changed line is still there after ↑ and ↓", async (_, press, changed) => {
    dice(8);
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 2{Enter}");
    await userEvent.type(input(), "{ArrowUp}");
    await userEvent.click(press());
    expect(input()).toHaveValue(changed);
    await userEvent.type(input(), "{ArrowDown}");
    expect(input()).toHaveValue(changed);
    await userEvent.type(input(), "{ArrowUp}");
    expect(input()).toHaveValue("(dex, stealth) diff 2");
    await userEvent.type(input(), "{ArrowDown}");
    expect(input()).toHaveValue(changed);
  });

  it("↑ and ↓ still walk the earlier commands, back to the line being typed", async () => {
    dice(8);
    render(<NeonShell />);
    await userEvent.type(input(), "(1){Enter}(2){Enter}(3");
    await userEvent.type(input(), "{ArrowUp}{ArrowUp}");
    expect(input()).toHaveValue("(1)");
    await userEvent.type(input(), "{ArrowDown}");
    expect(input()).toHaveValue("(2)");
    await userEvent.type(input(), "{ArrowDown}");
    expect(input()).toHaveValue("(3)");
  });

  it("reroll and willpower keep the difficulty", async () => {
    dice(2);
    render(<NeonShell />);
    await userEvent.type(input(), "(dex, stealth) diff 3{Enter}");
    await userEvent.type(input(), "reroll{Enter}");
    expect(log()).toHaveTextContent(/difficulty 3/i);
    await userEvent.type(input(), "willpower{Enter}");
    expect(log()).toHaveTextContent(/re-roll of No\.\d+/);
    expect(log()).toHaveTextContent(/difficulty 3/i);
  });
});
