import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, saveText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

let key: string;
beforeEach(() => {
  localStorage.clear();
  // Before 1.05 the app started unlocked; these tests were written for that. Locked tests say so.
  localStorage.setItem("kk.locked", "0");
  key = seedMarguerite();
});

const page = () => screen.getByRole("main");

describe("Core page", () => {
  it("tapping a Hunger bar sets Hunger", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Set Hunger to 4" }));
    expect(screen.getByLabelText("Hunger 4 of 5")).toBeInTheDocument();
    expect(loadText(key)).toContain("  hunger: 4\n");
  });

  it("Rouse and Feed buttons run their commands (while locked)", async () => {
    setLocked(true);
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Feed −1" }));
    expect(screen.getByLabelText("Hunger 1 of 5")).toBeInTheDocument();
    await userEvent.click(within(page()).getByRole("button", { name: "Rouse" }));
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("Rouse check");
  });

  it("tapping an empty Health box adds superficial damage", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: /^Health box 2: empty/ }));
    expect(loadText(key)).toContain("health:    { max: 5, superficial: 2, aggravated: 0 }");
  });

  it("− on Health max shows the formula note and Use 5 puts it back", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Lower Health max" }));
    expect(page()).toHaveTextContent("Formula says 5");
    await userEvent.click(within(page()).getByRole("button", { name: "Use 5" }));
    expect(page()).not.toHaveTextContent("Formula says");
  });

  it("+ stains stores the new count", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Raise stains" }));
    expect(loadText(key)).toContain("humanity:  { rating: 7, stains: 2 }");
  });

  it("dots set an attribute", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Set Wits to 3" }));
    expect(within(page()).getByRole("group", { name: "Wits: 3 of 5" })).toBeInTheDocument();
    expect(loadText(key)).toContain("  wits: 3\n");
  });

  it("locked: tapping a trait name adds it to the command line", async () => {
    setLocked(true);
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Stealth" }));
    await userEvent.click(within(page()).getByRole("button", { name: "Dexterity" }));
    expect(screen.getByRole("textbox", { name: "Command line for rolls and commands" })).toHaveValue("(stealth, dexterity)");
  });

  it("locked (v1.01): dots are disabled", async () => {
    setLocked(true);
    render(<NeonShell />);
    const fixed = within(page()).getAllByRole("button").filter((b) => /^Set (?!Hunger)/.test(b.getAttribute("aria-label") ?? ""));
    expect(fixed.length).toBeGreaterThan(40);
    for (const b of fixed) expect(b).toBeDisabled();
  });

  it("the maximums' buttons show only while unlocked, spending included (1.13)", async () => {
    saveText(key, loadText(key)!.replace("health:    { max: 5", "health:    { max: 6"));
    setLocked(true);
    render(<NeonShell />);
    const names = ["Raise Health max", "Lower Health max", "Raise Willpower max", "Lower Willpower max", "Use 5"];
    const shown = () => names.filter((name) => within(page()).queryByRole("button", { name }) !== null);
    const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
    const always = () => {
      for (const name of ["Raise Humanity", "Lower Humanity", "Raise stains", "Lower stains"]) expect(within(page()).getByRole("button", { name })).toBeEnabled();
    };
    expect(shown()).toEqual([]);
    expect(page()).toHaveTextContent("max 6");
    expect(page()).toHaveTextContent("max 5");
    expect(page()).toHaveTextContent("Formula says 5.");
    always();

    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: "Lock editing" }));
    await go("Core");
    expect(shown()).toEqual(names);
    expect(page()).toHaveTextContent(
      "Unlocked: tap to change dots, maximums and trackers. Double-click or hold a skill to edit its specialties. Lock to roll.",
    );
    always();

    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await go("Core");
    expect(shown()).toEqual(names);
    expect(page()).toHaveTextContent("Unlocked: tap to change dots, maximums and trackers. Double-click or hold a skill to edit its specialties. Lock to roll.");
    always();
  });

  it("locked (v1.01): Hunger, damage boxes, Humanity, stains, Rouse and Feed still change and save", async () => {
    setLocked(true);
    render(<NeonShell />);
    const live = within(page()).getAllByRole("button").filter((b) => /^(Set Hunger|Hunger \d|Health box|Willpower box|Humanity box|Lower Humanity|Raise Humanity|Lower stains|Raise stains)/.test(b.getAttribute("aria-label") ?? ""));
    expect(live.length).toBeGreaterThan(25);
    for (const b of live) expect(b).toBeEnabled();
    expect(within(page()).getByRole("button", { name: "Rouse" })).toBeEnabled();
    expect(within(page()).getByRole("button", { name: "Feed −1" })).toBeEnabled();
    await userEvent.click(within(page()).getByRole("button", { name: "Set Hunger to 4" }));
    expect(loadText(key)).toContain("  hunger: 4\n");
    await userEvent.click(within(page()).getByRole("button", { name: "Raise stains" }));
    expect(loadText(key)).toContain("humanity:  { rating: 7, stains: 2 }");
  });

  it("both trait cards carry the traits class", () => {
    render(<NeonShell />);
    for (const heading of ["Attributes", "Skills"]) {
      const card = within(page()).getByRole("heading", { name: heading }).closest("section");
      expect(card).toHaveClass("traits");
    }
  });
});
