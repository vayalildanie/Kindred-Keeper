import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { blankSheetText } from "@/lib/sheet/blank";
import { createSheet, listSheets, loadText } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

const NOTES = "Notes on your file";
let key: string;
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const block = () => within(page()).queryByRole("region", { name: NOTES });
const toggle = () => within(page()).getByRole("switch", { name: "Notes on Your File" });
async function importFile(text: string, name = "file.yaml") {
  fireEvent.change(screen.getByLabelText("Import .yaml"), { target: { files: [new File([text], name, { type: "text/yaml" })] } });
}

describe("notes on Core, Powers and Story (2.0)", () => {
  it("all three pages show the same list; on Core it comes after Skills and before Command Shortcuts", async () => {
    render(<NeonShell />);
    const lists: string[] = [];
    for (const name of ["Core", "Powers", "Story"]) {
      await go(name);
      lists.push(block()!.textContent!);
    }
    expect(lists[0]).toContain("Obfuscate is out of clan for Toreador");
    expect(new Set(lists).size).toBe(1);
    await go("Core");
    const titles = within(page()).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    const at = titles.indexOf(NOTES);
    expect(titles[at - 1]).toMatch(/^Skills/);
    expect(titles[at + 1]).toMatch(/^Command Shortcuts/);
  });

  it("nothing to say, no block", async () => {
    localStorage.clear();
    seedMarguerite(blankSheetText("Ana", "Brujah"));
    render(<NeonShell />);
    for (const name of ["Core", "Powers", "Story"]) {
      await go(name);
      expect(block(), name).toBeNull();
    }
  });
});

describe("the switch on More (2.0)", () => {
  it("is on at first, after Calculate the odds, and says what it does", async () => {
    render(<NeonShell />);
    await go("More");
    const names = within(page()).getAllByRole("switch").map((s) => s.textContent);
    expect(names.indexOf("Notes on Your File")).toBe(names.indexOf("Calculate the odds") + 1);
    expect(toggle()).toBeChecked();
    expect(page()).toHaveTextContent("On: Core, Powers and Story list anything in the file that doesn't fit the rules.");
    await userEvent.click(toggle());
    expect(toggle()).not.toBeChecked();
    expect(page()).toHaveTextContent("Off: these notes are hidden on this device, for every character. A file that can't be opened still says why.");
  });

  it("off hides the block on every page, after a reload and for another character, and never touches the file", async () => {
    const other = createSheet(MARGUERITE.replace("name: Marguerite Vale", "name: Celeste").replace("kk-7f3a2c", "kk-7f3a2d"));
    const { unmount } = render(<NeonShell />);
    await go("More");
    await userEvent.click(toggle());
    const hidden = async () => {
      for (const name of ["Core", "Powers", "Story"]) {
        await go(name);
        expect(block(), name).toBeNull();
      }
    };
    await hidden();
    unmount();
    render(<NeonShell />);
    await hidden();
    await go("More");
    await userEvent.click(within(page()).getByRole("button", { name: /Celeste.*Open this character/ }));
    await hidden();
    expect(loadText(key)).toBe(MARGUERITE);
    expect(loadText(other)).not.toContain("fileNotes");
  });

  it("off hides an import's notes; turned back on, they appear", async () => {
    render(<NeonShell />);
    await go("More");
    await userEvent.click(toggle());
    await importFile(MARGUERITE);
    const status = await screen.findByText("Replaced Marguerite Vale");
    const message = status.closest<HTMLElement>("[role=status]")!;
    expect(message).not.toHaveTextContent("out of clan");
    await userEvent.click(toggle());
    expect(message).toHaveTextContent("Obfuscate is out of clan for Toreador");
  });

  it("off, a file that can't be opened still says why, with its line", async () => {
    render(<NeonShell />);
    await go("More");
    await userEvent.click(toggle());
    const count = listSheets().length;
    await importFile("name: A\nclan: B\nskills:\n\tbrawl: 2\n");
    expect(await within(page()).findByRole("alert")).toHaveTextContent("line 4");
    expect(listSheets()).toHaveLength(count);
  });

  it("with storage blocked it still flips", async () => {
    render(<NeonShell />);
    await go("More");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    await userEvent.click(toggle());
    expect(toggle()).not.toBeChecked();
    // It lasts until a reload, on every page and back on More.
    for (const name of ["Core", "Powers", "Story"]) {
      await go(name);
      expect(block(), name).toBeNull();
    }
    await go("More");
    expect(toggle()).not.toBeChecked();
    await userEvent.click(toggle());
    await go("Core");
    expect(block()).not.toBeNull();
  });
});
