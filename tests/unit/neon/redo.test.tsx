import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

// Marguerite: Blood Potency 1 (Blood Surge +2), Hunger 2, Dexterity 3 + Stealth 2 = 5 dice, Willpower 1 superficial.
let key = "";
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
const panel = () => screen.getByRole("complementary", { name: "Roll results" });
const open = () => panel().querySelector("article.rc");
const note = () => within(panel()).queryByRole("status");
const savedReceipts = () => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.receipts;
};
const tracking = () => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.tracking;
};
const newestTiles = () => within(panel()).getAllByRole("img", { name: /^Normal dice/ })[0].getAttribute("aria-label")!;
const hungerIs = (n: number) => expect(screen.getByLabelText(`Hunger ${n} of 5`)).toBeInTheDocument();

/** Deterministic d10 sequence (1..10); once exhausted, repeats `fallback`. */
function rngSequence(faces: number[], fallback = 4) {
  let i = 0;
  return vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    const face = i < faces.length ? faces[i++] : fallback;
    a[0] = face - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
}

describe("redo in the roll log (v1.07)", () => {
  it("preserves exact undone dice and receipt number without re-rolling", async () => {
    const spy = rngSequence([9, 7, 2, 10, 1], 4);
    render(<NeonShell />);

    await type("(dex, stealth)");
    expect(open()).toHaveTextContent("No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");

    await type("undo");
    expect(open()).toBeNull();
    expect(note()).toHaveTextContent("Undid (dex, stealth)");

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 3; // face 4 for everything if re-rolled
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    expect(note()).toHaveTextContent("Redid (dex, stealth)");
    expect(open()).toHaveTextContent("No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");
    expect(savedReceipts()[0]?.roll?.dice).toEqual([
      { value: 9, hunger: false },
      { value: 7, hunger: false },
      { value: 2, hunger: false },
      { value: 10, hunger: true },
      { value: 1, hunger: true },
    ]);
  });

  it("multi-step undo then redo restores each receipt and sheet state in order", async () => {
    const spy = rngSequence([9, 7, 2, 10, 1, 3], 8);
    render(<NeonShell />);

    await type("(dex, stealth)");
    await type("rouse");
    hungerIs(3);

    await type("undo");
    await type("undo");
    hungerIs(2);
    expect(open()).toBeNull();
    expect(savedReceipts()).toEqual([]);

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 7; // face 8 (would hold Hunger at 2 and roll all 8s if re-rolled)
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    hungerIs(2);
    expect(open()).toHaveTextContent("No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");

    await type("redo");
    hungerIs(3);
    expect(open()).toHaveTextContent("No.0002");
    expect(within(panel()).getByRole("img", { name: "Rouse dice: 3" })).toBeInTheDocument();
  });

  it("inline Blood Surge (dex, stealth) bs undo then redo restores Hunger, Rouse die, and surged roll dice in one step", async () => {
    const spy = rngSequence([2, 9, 6, 8, 7, 10, 4, 1], 5);
    render(<NeonShell />);

    await type("(dex, stealth) bs");
    hungerIs(3);
    expect(within(panel()).getByRole("img", { name: "Blood Surge Rouse die: 2" })).toBeInTheDocument();
    expect(newestTiles()).toBe(
      "Normal dice: 1 is 9, 2 is 6, 3 is 8 (Blood Surge), 4 is 7 (Blood Surge). Hunger dice: 10, 4, 1.",
    );

    await type("undo");
    hungerIs(2);
    expect(open()).toBeNull();

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 4; // face 5
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    hungerIs(3);
    expect(note()).toHaveTextContent("Redid (dex, stealth) bs");
    expect(within(panel()).getByRole("img", { name: "Blood Surge Rouse die: 2" })).toBeInTheDocument();
    expect(newestTiles()).toBe(
      "Normal dice: 1 is 9, 2 is 6, 3 is 8 (Blood Surge), 4 is 7 (Blood Surge). Hunger dice: 10, 4, 1.",
    );
  });

  it("standalone bs -> undo -> redo restores Hunger and waiting Blood Surge notice", async () => {
    const spy = rngSequence([2], 9);
    render(<NeonShell />);

    await type("bs");
    hungerIs(3);

    await type("undo");
    hungerIs(2);

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 8; // face 9 (would hold Hunger at 2 if re-rolled)
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    hungerIs(3);
    expect(note()).toHaveTextContent("Redid bs · Blood Surge +2 waits again");
    expect(within(panel()).getByRole("img", { name: "Rouse dice: 2" })).toBeInTheDocument();

    await type("(dex, stealth)");
    expect(Number(panel().querySelector(".rc-pool b")!.textContent)).toBe(7);
  });

  it("Willpower re-roll undo -> redo restores Willpower damage and exact re-rolled dice", async () => {
    const spy = rngSequence([9, 3, 2, 8, 4, 10, 7], 1);
    render(<NeonShell />);

    await type("(dex, stealth)");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 3, 3 is 2. Hunger dice: 8, 4.");

    await type("willpower");
    expect(tracking().willpower.superficial).toBe(2);
    expect(open()).toHaveTextContent("re-roll of No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 10. Hunger dice: 8, 4.");

    await type("undo");
    expect(tracking().willpower.superficial).toBe(1);

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 0; // face 1
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    expect(tracking().willpower.superficial).toBe(2);
    expect(open()).toHaveTextContent("No.0002");
    expect(open()).toHaveTextContent("re-roll of No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 10. Hunger dice: 8, 4.");
  });

  describe("invalidation (Review Focus 3)", () => {
    it("undo then tapping Hunger bar invalidates redo and leaves Hunger at the tapped value", async () => {
      rngSequence([9, 7, 2, 10, 1], 4);
      render(<NeonShell />);

      await type("(dex, stealth)");
      await type("undo");

      const main = screen.getByRole("main");
      await userEvent.click(within(main).getByRole("button", { name: "Set Hunger to 4" }));
      hungerIs(4);

      await type("redo");
      expect(open()).toHaveTextContent("Nothing to redo");
      hungerIs(4);
    });

    it("undo then tapping Hunger bar when a Hunger tap was already top receipt still invalidates redo", async () => {
      rngSequence([9, 7, 2, 10, 1], 4);
      render(<NeonShell />);

      const main = screen.getByRole("main");
      await userEvent.click(within(main).getByRole("button", { name: "Set Hunger to 3" }));
      await type("(dex, stealth)");
      await type("undo");

      // Merges into the existing No.1 tap receipt without changing top receipt number!
      await userEvent.click(within(main).getByRole("button", { name: "Set Hunger to 4" }));
      hungerIs(4);

      await type("redo");
      expect(open()).toHaveTextContent("Nothing to redo");
      hungerIs(4);
    });

    it("undo then running a new command (3) invalidates redo", async () => {
      rngSequence([9, 7, 2, 10, 1], 4);
      render(<NeonShell />);

      await type("(dex, stealth)");
      await type("undo");
      await type("(3)");
      await type("redo");
      expect(open()).toHaveTextContent("Nothing to redo");
    });

    it("undo then help, clear, or invalid command leaves redo intact", async () => {
      const spy = rngSequence([9, 7, 2, 10, 1], 4);
      render(<NeonShell />);

      await type("(dex, stealth)");
      await type("undo");

      spy.mockImplementation(((a: Uint32Array) => {
        a[0] = 3; // face 4
        return a;
      }) as unknown as typeof crypto.getRandomValues);

      await type("help");
      await type("clear");
      await type("notacommand");
      await type("redo");

      expect(note()).toHaveTextContent("Redid (dex, stealth)");
      expect(open()).toHaveTextContent("No.0001");
      expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");
    });

    it("reroll clears any redo stack", async () => {
      rngSequence([8, 7, 6, 9, 8, 7, 5, 4, 3, 2], 4);
      render(<NeonShell />);

      await type("(3)");
      await type("(4)");
      await type("undo");
      await type("reroll");
      await type("redo");

      expect(open()).toHaveTextContent("Nothing to redo");
    });
  });

  it("isolates redo stacks per character across character switches", async () => {
    const spy = rngSequence([9, 7, 2, 10, 1], 4);
    render(<NeonShell />);

    await type("(dex, stealth)");
    await type("undo");

    const nav = screen.getByRole("navigation", { name: "Pages" });
    await userEvent.click(within(nav).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "New character" }));

    await type("redo");
    expect(open()).toHaveTextContent("Nothing to redo");

    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /^Marguerite Vale/ }));
    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 3; // face 4
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    await type("redo");
    expect(note()).toHaveTextContent("Redid (dex, stealth)");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");
  });

  it("works inside a ;-chained command line", async () => {
    rngSequence([9, 7, 2, 10, 1], 4);
    render(<NeonShell />);

    await type("(dex, stealth); undo; redo");
    expect(note()).toHaveTextContent("Redid (dex, stealth)");
    expect(open()).toHaveTextContent("No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");
  });

  it("redoes an undone tap with 'Redid tap: …' notice, and refuses redo when nothing was undone", async () => {
    render(<NeonShell />);

    await type("redo");
    expect(open()).toHaveTextContent("Nothing to redo");

    const main = screen.getByRole("main");
    await userEvent.click(within(main).getByRole("button", { name: "Set Hunger to 4" }));
    hungerIs(4);

    await type("undo");
    hungerIs(2);
    expect(note()).toHaveTextContent("Undid tap: Hunger 2 → 4");

    await type("redo");
    hungerIs(4);
    expect(note()).toHaveTextContent("Redid tap: Hunger 2 → 4");
  });

  it("editing notes after undo does not invalidate redo, and reroll still targets the roll", async () => {
    const spy = rngSequence([9, 7, 2, 10, 1], 4);
    render(<NeonShell />);

    await type("(dex, stealth)");
    await type("undo");

    const nav = screen.getByRole("navigation", { name: "Pages" });
    await userEvent.click(within(nav).getByRole("button", { name: "Story" }));
    const notes = within(screen.getByRole("main")).getByRole("textbox", { name: "Notes" });
    await userEvent.type(notes, "Session 1 note");

    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 3; // face 4 if re-rolled
      return a;
    }) as unknown as typeof crypto.getRandomValues);
    await type("redo");
    expect(note()).toHaveTextContent("Redid (dex, stealth)");
    expect(newestTiles()).toBe("Normal dice: 1 is 9, 2 is 7, 3 is 2. Hunger dice: 10, 1.");

    await type("reroll");
    expect(open()).toHaveTextContent("No.0001");
    expect(newestTiles()).toBe("Normal dice: 1 is 4, 2 is 4, 3 is 4. Hunger dice: 4, 4.");
    expect(notes).toHaveValue("Session 1 note");
  });
});
