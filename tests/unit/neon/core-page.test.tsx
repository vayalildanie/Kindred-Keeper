import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

let key: string;
beforeEach(() => {
  localStorage.clear();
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

  it("Rouse and Feed buttons run their commands", async () => {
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

  it("tapping a trait name adds it to the command line", async () => {
    render(<NeonShell />);
    await userEvent.click(within(page()).getByRole("button", { name: "Stealth" }));
    await userEvent.click(within(page()).getByRole("button", { name: "Dexterity" }));
    expect(screen.getByRole("textbox", { name: "Command line for rolls and commands" })).toHaveValue("stealth + dexterity");
  });

  it("locked: every control on the page is disabled", () => {
    setLocked(true);
    render(<NeonShell />);
    const editors = within(page()).getAllByRole("button").filter((b) => /^(Set|Lower|Raise|Health box|Willpower box|Humanity box)/.test(b.getAttribute("aria-label") ?? ""));
    expect(editors.length).toBeGreaterThan(40);
    for (const b of editors) expect(b).toBeDisabled();
  });
});
