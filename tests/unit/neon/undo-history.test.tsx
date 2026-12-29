import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

// Marguerite: Hunger 2, Health 5 with 1 superficial, Willpower 5 with 1 superficial.
let key = "";
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
/** Pastes a command and presses Enter (pasting, not typing key by key, keeps these long scenarios fast). */
const type = async (s: string) => {
  await userEvent.click(input());
  await userEvent.paste(s);
  await userEvent.keyboard("{Enter}");
};
const panel = () => screen.getByRole("complementary", { name: "Roll results" });
const receipts = () => [...panel().querySelectorAll(".rlist > .rc, .rlist > .mini-b")];
const open = () => panel().querySelector("article.rc");
const note = () => within(panel()).queryByRole("status");
const tracking = () => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.tracking;
};
/** Every die shows 3: every roll fails, so Willpower always has dice to re-roll. */
const threes = () =>
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = 2;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
const healthBox = (n: number) => screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith(`Health box ${n}:`))!;

describe("one undo history: taps join it", () => {
  it("a tap between rolls is undone first, then the rolls, back to the Willpower re-roll", async () => {
    threes();
    render(<NeonShell />);
    await type("(5)");
    await type("willpower");
    await type("(3)");
    await userEvent.click(healthBox(2));
    expect(tracking().health.superficial).toBe(2);

    await type("undo");
    expect(tracking().health.superficial).toBe(1);
    expect(note()).toHaveTextContent("Undid tap: Health superficial 1 → 2");
    await type("undo");
    expect(note()).toHaveTextContent("Undid (3)");
    await type("undo");
    expect(note()).toHaveTextContent("Undid willpower");
    expect(tracking().willpower.superficial).toBe(1);

    await type("willpower 2 3");
    expect(open()).toHaveTextContent("re-roll of No.0001");
    expect(tracking().willpower.superficial).toBe(2);
  });

  it("taps on the same value in a row are one receipt, undone together (1.05)", async () => {
    render(<NeonShell />);
    await type("(3)");
    await userEvent.click(healthBox(2));
    await userEvent.click(healthBox(3));
    expect(tracking().health.superficial).toBe(3);
    await type("undo");
    expect(tracking().health.superficial).toBe(1);
    expect(note()).toHaveTextContent("Undid tap: Health superficial 1 → 3");
    await type("undo");
    expect(note()).toHaveTextContent("Undid (3)");
  });

  it("taps on different values are undone one at a time, newest first", async () => {
    render(<NeonShell />);
    await userEvent.click(healthBox(2));
    await type("hunger 4");
    await type("undo");
    expect(tracking().hunger).toBe(2);
    await type("undo");
    expect(tracking().health.superficial).toBe(1);
  });

  it("a tap with no command before it can be undone too", async () => {
    render(<NeonShell />);
    await userEvent.click(healthBox(2));
    await type("undo");
    expect(tracking().health.superficial).toBe(1);
  });

  it("reroll with a tap on top says to undo the tap first, and changes nothing", async () => {
    render(<NeonShell />);
    await type("(3)");
    await userEvent.click(healthBox(2));
    await type("reroll");
    expect(open()).toHaveTextContent('Nothing to reroll: the last change was a tap (Health superficial 1 → 2). Use undo to take it back');
    expect(tracking().health.superficial).toBe(2);
  });
});

describe("undo removes the receipt and prints none", () => {
  it("the undone receipt goes; the note says what was undone; the newest left is open", async () => {
    render(<NeonShell />);
    await type("(3)");
    await type("(4)");
    await type("undo");
    expect(receipts()).toHaveLength(1);
    expect(open()!.querySelector(".rc-in")).toHaveTextContent("(3)");
    expect(note()).toHaveTextContent("Undid (4)");
    expect(panel().querySelector(".mini-b .mr.k")).toBeNull();
  });

  it("the note goes away with the next command", async () => {
    render(<NeonShell />);
    await type("(3)");
    await type("undo");
    expect(note()).not.toBeNull();
    await type("(4)");
    expect(note()).toBeNull();
  });

  it("a failed undo is still an error receipt", async () => {
    render(<NeonShell />);
    await type("undo");
    expect(open()).toHaveTextContent("Nothing to undo");
  });
});

describe("a Willpower receipt names the roll it re-rolled", () => {
  it("willpower right after a roll", async () => {
    threes();
    render(<NeonShell />);
    await type("(5)");
    await type("willpower");
    expect(open()).toHaveTextContent("re-roll of No.0001");
  });

  it("reroll of a willpower still names the first roll", async () => {
    threes();
    render(<NeonShell />);
    await type("(5)");
    await type("willpower");
    await type("reroll");
    expect(open()).toHaveTextContent("re-roll of No.0001");
  });
});

describe("remorse in the roll log (1.03)", () => {
  it("a Remorse check is not a roll Willpower can re-roll; undo puts Humanity and stains back", async () => {
    threes();
    render(<NeonShell />);
    await type("remorse");
    expect(tracking().humanity).toEqual({ rating: 6, stains: 0 });
    await type("willpower");
    expect(open()).toHaveTextContent("Nothing to re-roll yet");
    await type("undo");
    await type("undo");
    expect(tracking().humanity).toEqual({ rating: 7, stains: 1 });
  });
});

describe("damage past the last empty box (2.0)", () => {
  it("undo and redo of dmg 7 give both numbers back", async () => {
    render(<NeonShell />);
    await type("dmg 2");
    expect(tracking().health).toMatchObject({ max: 5, superficial: 3, aggravated: 0 });
    await type("dmg 7");
    expect(tracking().health).toMatchObject({ superficial: 0, aggravated: 5 });
    await type("undo");
    expect(tracking().health).toMatchObject({ superficial: 3, aggravated: 0 });
    await type("redo");
    expect(tracking().health).toMatchObject({ superficial: 0, aggravated: 5 });
    expect(note()).toHaveTextContent("Redid dmg 7");
  });
});
