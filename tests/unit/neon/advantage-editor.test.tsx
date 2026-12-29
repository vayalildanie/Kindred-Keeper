import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

let key: string;
beforeEach(() => {
  localStorage.clear();
  // 45 earned, 15 spent: 30 left.
  key = seedMarguerite(MARGUERITE.replace("earned: 15, spent: 15", "earned: 45, spent: 15").replace("loresheets: {}", "loresheets:\n  Week of Nightmares: 1"));
});

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const entry = (name: string) => within(page()).getByRole("button", { name });
const dialog = () => screen.getByRole("dialog");
const press = (name: string) => userEvent.click(within(dialog()).getByRole("button", { name }));
const box = () => within(dialog()).getByRole("textbox", { name: "Name" });
const price = () => within(dialog()).getByRole("status").textContent;

async function story(mode: "locked" | "editing" | "spending" = "editing") {
  setLocked(mode === "locked");
  render(<NeonShell />);
  if (mode === "spending") {
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
  }
  await go("Story");
}
async function edit(name: string, mode: "editing" | "spending" = "editing") {
  await story(mode);
  await userEvent.dblClick(entry(name));
  return dialog();
}

describe("opening an advantage or flaw (1.14)", () => {
  it("locked, a double-click opens nothing", async () => {
    await story("locked");
    await userEvent.dblClick(entry("Resources"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["editing", "spending"] as const)("%s: a double-click, a hold or Enter opens it; one click doesn't", async (mode) => {
    await story(mode);
    expect(entry("Resources")).toHaveAttribute("title", "Double-click or hold to edit");
    await userEvent.click(entry("Resources"));
    expect(screen.queryByRole("dialog")).toBeNull();
    await new Promise((r) => setTimeout(r, 450));
    await userEvent.dblClick(entry("Resources"));
    expect(dialog()).toBeInTheDocument();
    await press("Close");
    expect(entry("Resources")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(dialog()).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(entry("Resources")).toHaveFocus();
    fireEvent.pointerDown(entry("Resources"), { button: 0 });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it.each([
    ["Beautiful", "Edit Merit"],
    ["Resources", "Edit Background"],
    ["Week of Nightmares", "Edit Loresheet"],
    ["Enemy (Rival Singer)", "Edit Flaw"],
  ])("%s: %s", async (name, heading) => {
    expect(await edit(name)).toHaveAccessibleName(heading);
  });

  it("says where it came from", async () => {
    expect(await edit("Herd")).toHaveTextContent("From predator type.");
  });

  it("the page says how, by mode", async () => {
    await story();
    expect(page()).toHaveTextContent("Double-click or hold an advantage or flaw to change its name or dots.");
    await go("Advance");
    await userEvent.click(within(page()).getByRole("button", { name: "Spend experience" }));
    await go("Story");
    expect(page()).toHaveTextContent("Double-click or hold an advantage or flaw to change its dots.");
  });
});

describe("its dots (1.14)", () => {
  it("change at once, from 1 to 6, and the keyboard never loses its place", async () => {
    await edit("Resources");
    await press("More dots");
    expect(loadText(key)).toContain("  Resources: 3\n");
    expect(within(dialog()).getByRole("img", { name: "3 dots" })).toBeInTheDocument();
    for (let i = 0; i < 3; i++) await press("More dots");
    expect(within(dialog()).getByRole("button", { name: "More dots" })).toBeDisabled();
    expect(dialog()).toHaveTextContent("6 dots");
    expect(dialog()).not.toHaveTextContent("the most");
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    for (let i = 0; i < 5; i++) await press("Fewer dots");
    expect(within(dialog()).getByRole("button", { name: "Fewer dots" })).toBeDisabled();
    expect(within(dialog()).getByRole("img", { name: "1 dot" })).toBeInTheDocument();
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    expect(loadText(key)).toContain("  Resources: 1\n");
    expect(within(dialog()).queryByRole("status")).toBeNull();
  });

  it("lists show only the dots held; skills still show five", async () => {
    await story("locked");
    const row = within(page()).getByText("Resources").closest("li")!;
    expect(row.querySelectorAll(".pips i")).toHaveLength(2);
    expect(row.querySelectorAll(".pips i.on")).toHaveLength(2);
    await go("Core");
    expect(within(page()).getByRole("group", { name: "Stealth: 2 of 5" }).querySelectorAll(".dot")).toHaveLength(5);
  });

  it("one written with no dots reads 0 dots, and can get its first", async () => {
    localStorage.clear();
    key = seedMarguerite(MARGUERITE.replace("  Resources: 2\n", "  Resources:\n"));
    await edit("Resources");
    expect(within(page()).getByText("Resources").closest("li")).toHaveTextContent("0 dots");
    await press("More dots");
    expect(loadText(key)).toContain("  Resources: 1\n");
  });
});

describe("its name (1.14)", () => {
  it("Save name and Enter rename it, and closing goes back to it", async () => {
    await edit("Resources");
    await userEvent.clear(box());
    await userEvent.type(box(), "  Old   Money ");
    await press("Save name");
    expect(loadText(key)).toContain("  Old Money: 2\n");
    expect(box()).toHaveValue("Old Money");
    await userEvent.type(box(), "bags{Enter}");
    expect(loadText(key)).toContain("  Old Moneybags: 2\n");
    await press("More dots");
    expect(loadText(key)).toContain("  Old Moneybags: 3\n");
    await press("Close");
    expect(entry("Old Moneybags")).toHaveFocus();
  });

  it("blank or taken is refused in words and keeps the text, and so does changing the dots halfway", async () => {
    await edit("Herd");
    const before = loadText(key);
    await userEvent.clear(box());
    await press("Save name");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("It needs a name.");
    await userEvent.type(box(), "Resources");
    expect(within(dialog()).queryByRole("alert")).toBeNull();
    await press("Save name");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Resources is already on your sheet.");
    expect(loadText(key)).toBe(before);
    await press("More dots");
    expect(box()).toHaveValue("Resources");
    expect(loadText(key)).toContain("Herd:");
  });

  it("only capitals changed is fine", async () => {
    await edit("Resources");
    await userEvent.clear(box());
    await userEvent.type(box(), "RESOURCES{Enter}");
    expect(loadText(key)).toContain("  RESOURCES: 2\n");
  });
});

describe("while spending (1.14)", () => {
  it("the name is fixed and the price follows the dots", async () => {
    await edit("Resources", "spending");
    expect(within(dialog()).queryByRole("textbox")).toBeNull();
    expect(dialog()).toHaveTextContent("Finish spending experience to change the name.");
    expect(price()).toBe("3 XP for each new dot · 30 XP left");
    await press("More dots");
    await press("More dots");
    expect(price()).toBe("2 → 4 dots costs 6 XP · 24 XP left");
    expect(screen.getByRole("banner")).toHaveTextContent("Spending XP · 24 left");
    for (let i = 0; i < 3; i++) await press("Fewer dots");
    expect(price()).toBe("3 XP for each new dot · 30 XP left");
  });

  it("over what's left is allowed and says so", async () => {
    localStorage.clear();
    key = seedMarguerite();
    await edit("Resources", "spending");
    await press("More dots");
    expect(price()).toBe("2 → 3 dots costs 3 XP · 3 XP over");
  });

  it("a flaw costs nothing", async () => {
    await edit("Enemy (Rival Singer)", "spending");
    await press("More dots");
    expect(price()).toBe("Flaws cost no XP and give none back. · 30 XP left");
  });
});

describe("one name, listed twice in capitals and small letters (1.14 patch)", () => {
  it("can't be edited, and the message says why", async () => {
    key = seedMarguerite(MARGUERITE.replace("  Resources: 2", "  haven: 1\n  Haven: 2"));
    const before = loadText(key);
    await edit("Haven");
    await press("More dots");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Your file lists Haven more than once. Export, rename one in a text editor, then import.");
    expect(loadText(key)).toBe(before);
  });
});
