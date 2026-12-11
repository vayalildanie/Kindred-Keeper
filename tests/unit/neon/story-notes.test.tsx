import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";
import { as104 } from "../sheet/open";

beforeEach(() => {
  localStorage.clear();
  setLocked(true);
});

async function openStory() {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
  return screen.getByRole("main");
}

describe("Story Notes journal (1.09)", () => {
  it("starts at 3 rows, inserts newline on Shift+Enter, blurs on Enter without running a command, and saves", async () => {
    const key = seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" });
    expect(box).toHaveAttribute("rows", "3");

    await userEvent.click(box);
    await userEvent.keyboard("First{Shift>}{Enter}{/Shift}Second");
    expect(box).toHaveValue("First\nSecond");

    await userEvent.keyboard("{Enter}");
    expect(box).not.toHaveFocus();
    expect(box).toHaveValue("First\nSecond");

    const r = readSheet(loadText(key)!);
    expect(r.ok && r.sheet.notes).toBe("First\nSecond");
    expect(r.ok && r.sheet.receipts).toEqual([]);
  });

  it("supports multiline paste, blank lines, clearing, and ignores Enter during IME composition", async () => {
    const key = seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" }) as HTMLTextAreaElement;

    await userEvent.click(box);
    await userEvent.paste("Line 1\n\nLine 3");
    expect(box).toHaveValue("Line 1\n\nLine 3");

    fireEvent.compositionStart(box);
    fireEvent.keyDown(box, { key: "Enter", keyCode: 13, isComposing: true });
    expect(box).toHaveFocus();
    fireEvent.compositionEnd(box);

    await userEvent.clear(box);
    expect(box).toHaveValue("");
    const r = readSheet(loadText(key)!);
    expect(r.ok && r.sheet.notes).toBe("");
  });

  it("provides Insert line break at the selection for touch keyboards", async () => {
    const key = seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" }) as HTMLTextAreaElement;

    await userEvent.click(box);
    await userEvent.keyboard("HelloWorld");
    box.setSelectionRange(5, 5);
    await userEvent.click(within(main).getByRole("button", { name: "Insert line break" }));
    expect(box).toHaveValue("Hello\nWorld");
    const r = readSheet(loadText(key)!);
    expect(r.ok && r.sheet.notes).toBe("Hello\nWorld");
  });

  it("is editable in locked, unlocked, and spending modes", async () => {
    seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" });
    expect(box).toBeEnabled();

    const nav = screen.getByRole("navigation", { name: "Pages" });
    await userEvent.click(within(nav).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await userEvent.click(within(nav).getByRole("button", { name: "Story" }));
    expect(within(screen.getByRole("main")).getByRole("textbox", { name: "Notes" })).toBeEnabled();

    await userEvent.click(within(nav).getByRole("button", { name: "Advance" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" }));
    await userEvent.click(within(nav).getByRole("button", { name: "Story" }));
    expect(within(screen.getByRole("main")).getByRole("textbox", { name: "Notes" })).toBeEnabled();
  });

  it("keeps structured YAML notes read-only without an editable textbox", async () => {
    seedMarguerite(as104("name: Structured\nclan: Brujah\nnotes:\n  nights: [one, two]\n"));
    const main = await openStory();
    const region = within(main).getByRole("region", { name: "Notes" });
    expect(within(region).queryByRole("textbox")).toBeNull();
    expect(region).toHaveTextContent("These notes use structured YAML. Edit them in your file.");
  });
});
