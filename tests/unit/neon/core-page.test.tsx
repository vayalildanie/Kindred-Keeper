import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, setLocked } from "@/lib/storage/sheets";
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

  it("locked (v1.01): dots, maximums and the formula link are disabled", async () => {
    setLocked(true);
    render(<NeonShell />);
    const fixed = within(page()).getAllByRole("button").filter((b) => /^(Set (?!Hunger)|Lower .* max|Raise .* max|Lower Health max|Raise Health max)/.test(b.getAttribute("aria-label") ?? ""));
    expect(fixed.length).toBeGreaterThan(40);
    for (const b of fixed) expect(b).toBeDisabled();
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
