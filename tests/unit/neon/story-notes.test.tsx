import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";
import { as104 } from "../sheet/open";

beforeEach(() => {
  localStorage.clear();
  setLocked(true);
});
afterEach(() => vi.unstubAllGlobals());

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

  it.each([
    ["", "\n\n\n"],
    ["a", "a\n\n\n"],
  ])("Shift+Enter three times after %j adds three lines, and they are saved (v1.12)", async (text, expected) => {
    const key = seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" });
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.keyboard(`${text}{Shift>}{Enter}{Enter}{Enter}{/Shift}`);
    expect(box).toHaveValue(expected);
    const r = readSheet(loadText(key)!);
    expect(r.ok && r.sheet.notes).toBe(expected);
    expect(within(main).queryByRole("button", { name: "Insert line break" })).toBeNull();
  });

  it("with a mouse, the hint says how Enter works", async () => {
    seedMarguerite();
    const main = await openStory();
    expect(main).toHaveTextContent("Saved as you type. Shift+Enter adds a line; Enter finishes.");
  });

  it("on a touch screen Enter adds a line and keeps the box open (v1.12)", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(pointer: coarse)", media: q, addEventListener() {}, removeEventListener() {} }));
    const key = seedMarguerite();
    const main = await openStory();
    const box = within(main).getByRole("textbox", { name: "Notes" });
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.keyboard("a{Enter}{Enter}b");
    expect(box).toHaveFocus();
    expect(box).toHaveValue("a\n\nb");
    expect(main).toHaveTextContent("Saved as you type. Tap outside the box when you're done.");
    const r = readSheet(loadText(key)!);
    expect(r.ok && r.sheet.notes).toBe("a\n\nb");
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
