import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

// Marguerite: Blood Potency 1 (a surge adds 2 dice), Hunger 2, Dexterity 3 + Stealth 2 = 5 dice, Willpower 1 superficial.
let key = "";
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
const log = () => screen.getByRole("complementary", { name: "Roll results" });
/** Every d10 comes up as `face` from now on. */
const dice = (face: number) =>
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = face - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
/** Dice in the newest roll receipt. */
const lastPool = () => Number(log().querySelector(".rc-pool b")!.textContent);
const newestTiles = () => within(log()).getAllByRole("img", { name: /^Normal dice/ })[0].getAttribute("aria-label")!;
const hungerIs = (n: number) => expect(screen.getByLabelText(`Hunger ${n} of 5`)).toBeInTheDocument();
const wpSuperficial = () => screen.queryAllByLabelText(/^Willpower box \d+: superficial/).length;

describe("Blood Surge in play (v1.02)", () => {
  it("the next roll gets the surge dice once", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    expect(log()).toHaveTextContent("Blood Surge: rolled 8. Hunger holds at 2. +2 dice on your next roll");
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("commands that aren't dice-pool rolls leave it waiting", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bloodsurge");
    for (const c of ["hunger 3", "rouse", "help", "clear"]) await type(c);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
  });

  it("a second surge while one waits is refused and rolls no Rouse die", async () => {
    dice(1);
    render(<NeonShell />);
    await type("bs");
    hungerIs(3);
    await type("bs");
    expect(log()).toHaveTextContent("Blood Surge is already waiting");
    hungerIs(3);
  });

  it("a waiting surge stays with its character", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    const nav = screen.getByRole("navigation", { name: "Pages" });
    await userEvent.click(within(nav).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "New character" }));
    await type("(3)");
    expect(lastPool()).toBe(3);
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /^Marguerite Vale/ }));
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
  });

  it("undo after a surge puts Hunger back and nothing waits", async () => {
    dice(1);
    render(<NeonShell />);
    await type("bs");
    hungerIs(3);
    await type("undo");
    hungerIs(2);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("undo after a surged roll makes the surge wait again", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await type("(dex, stealth)");
    await type("u");
    expect(log()).toHaveTextContent("Undid (dex, stealth) · Blood Surge +2 waits again");
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("reroll after a surge rolls the Rouse die again from the same Hunger, and the bonus waits once", async () => {
    dice(1);
    render(<NeonShell />);
    await type("bs");
    await type("rr");
    hungerIs(3);
    expect(log().textContent!.match(/Blood Surge: rolled/g)).toHaveLength(1);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("reroll of a surged roll keeps the surge dice every time, and nothing waits after", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await type("(dex, stealth)");
    await type("reroll");
    expect(lastPool()).toBe(7);
    await type("reroll");
    expect(lastPool()).toBe(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("reroll of a Rouse check while a surge waits keeps the surge waiting", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await type("rouse");
    await type("rr");
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
  });

  it("reroll after willpower on a surged roll re-runs the Willpower re-roll on the surged dice, for one Willpower", async () => {
    const spy = dice(8);
    render(<NeonShell />);
    await type("bs");
    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues);
    await type("(dex, stealth)");
    dice(9);
    await type("wp");
    await type("rr");
    expect(wpSuperficial()).toBe(2);
    expect(lastPool()).toBe(7);
    expect(log()).toHaveTextContent("Reroll. Willpower re-roll.");
  });

  it("a pool chip uses a waiting surge too", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await userEvent.click(screen.getByRole("button", { name: "(dex, stealth)" }));
    expect(lastPool()).toBe(7);
  });

  it("willpower can pick a surge die by its number", async () => {
    const spy = dice(8);
    render(<NeonShell />);
    await type("bs");
    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues);
    await type("(dex, stealth)");
    expect(newestTiles()).toBe("Normal dice: 1 is 2, 2 is 2, 3 is 2, 4 is 2 (Blood Surge), 5 is 2 (Blood Surge). Hunger dice: 2, 2.");
    dice(9);
    await type("willpower 4");
    expect(newestTiles()).toBe("Normal dice: 1 is 2, 2 is 2, 3 is 2, 4 is 9 (Blood Surge), 5 is 2 (Blood Surge). Hunger dice: 2, 2.");
  });

  it("surge, roll, willpower, then undo three times returns everything to the start", async () => {
    const original = localStorage.getItem(key);
    const spy = dice(1);
    render(<NeonShell />);
    await type("bs");
    spy.mockImplementation(((a: Uint32Array) => {
      a[0] = 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
    dice(9);
    await type("wp");
    expect(wpSuperficial()).toBe(2);
    await type("u");
    expect(wpSuperficial()).toBe(1);
    await type("u");
    await type("u");
    hungerIs(2);
    expect(localStorage.getItem(key)).toBe(original);
    expect(log()).not.toHaveTextContent("Blood Surge: rolled");
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });

  it("a surge that raises Hunger to 5 still adds its dice, and the roll uses Hunger 5", async () => {
    render(<NeonShell />);
    await type("hunger 4");
    dice(1);
    await type("bs");
    hungerIs(5);
    dice(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(7);
    expect(newestTiles()).toMatch(/Hunger dice: 7, 7, 7, 7, 7\.$/);
  });

  it("inline '(dex, stealth) bs + diff 2' rolls Rouse + surged pool in one step, and supports reroll, willpower, and undo", async () => {
    const original = localStorage.getItem(key);
    let seq = [2, 2, 2, 2, 2, 2, 2, 2]; // Rouse die 2 (Hunger 2 → 3), then 7 failed dice (2s)
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
      const face = seq.length ? seq.shift()! : 2;
      a[0] = face - 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues);

    render(<NeonShell />);
    await type("(dex, stealth) bs + diff 2");
    hungerIs(3);
    expect(lastPool()).toBe(7);
    expect(log()).toHaveTextContent("difficulty 2");
    expect(within(log()).getByRole("img", { name: "Blood Surge Rouse die: 2" })).toBeInTheDocument();
    expect(newestTiles()).toBe(
      "Normal dice: 1 is 2, 2 is 2, 3 is 2 (Blood Surge), 4 is 2 (Blood Surge). Hunger dice: 2, 2, 2.",
    );

    // reroll undoes Hunger 3 → 2 and re-runs the inline Rouse + surged pool from Hunger 2
    seq = [8, 2, 2, 2, 2, 2, 2, 2]; // Rouse die 8 (Hunger holds at 2), then 7 failed dice (2s)
    await type("reroll");
    hungerIs(2);
    expect(lastPool()).toBe(7);
    expect(log()).toHaveTextContent("Reroll. Blood Surge Rouse: rolled 8 (Hunger holds at 2).");
    expect(newestTiles()).toBe(
      "Normal dice: 1 is 2, 2 is 2, 3 is 2, 4 is 2 (Blood Surge), 5 is 2 (Blood Surge). Hunger dice: 2, 2.",
    );

    // willpower re-rolls up to 3 failed normal dice on the inline-surged pool
    seq = [9, 9, 9];
    await type("willpower");
    expect(wpSuperficial()).toBe(2);
    expect(lastPool()).toBe(7);
    expect(log()).toHaveTextContent("re-roll of No.0001");
    expect(newestTiles()).toBe(
      "Normal dice: 1 is 9, 2 is 9, 3 is 9, 4 is 2 (Blood Surge), 5 is 2 (Blood Surge). Hunger dice: 2, 2.",
    );

    // undo twice restores Willpower and removes the inline-surged roll cleanly; also verify undo restores Hunger when Rouse failed
    await type("undo");
    expect(wpSuperficial()).toBe(1);
    await type("undo");
    expect(localStorage.getItem(key)).toBe(original);

    seq = [1, 7, 7, 7, 7, 7, 7, 7];
    await type("(dex, stealth) bs + diff 2");
    hungerIs(3);
    await type("undo");
    hungerIs(2);
    expect(localStorage.getItem(key)).toBe(original);
    spy.mockRestore();
    dice(7);
    await type("(dex, stealth)");
    expect(lastPool()).toBe(5);
  });
});

describe("Blood Surge in the preview and on the receipt (v1.02)", () => {
  const preview = () => screen.getByTestId("dice-preview");

  it("the preview numbers the normal dice and marks the surge and Hunger dice", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await userEvent.type(input(), "(dex, stealth)");
    const tiles = within(preview()).getByRole("img");
    expect(tiles).toHaveAccessibleName("5 normal dice, 2 of them Blood Surge, and 2 Hunger dice");
    const normal = within(preview()).getAllByTestId("die-normal");
    expect(normal.map((t) => t.querySelector("small")?.textContent)).toEqual(["1", "2", "3", "4", "5"]);
    expect(normal.map((t) => t.classList.contains("s"))).toEqual([false, false, false, true, true]);
    expect(within(preview()).getAllByTestId("die-hunger")).toHaveLength(2);
    expect(preview()).toHaveTextContent("Blood Surge +2");
  });

  it("when Hunger fills the pool, the preview marks the surge on Hunger dice", async () => {
    dice(8);
    render(<NeonShell />);
    await type("hunger 4");
    await type("bs");
    await userEvent.type(input(), "(2)");
    expect(within(preview()).getByRole("img")).toHaveAccessibleName("0 normal dice and 4 Hunger dice, 2 of them Blood Surge");
    const hunger = within(preview()).getAllByTestId("die-hunger");
    expect(hunger.map((t) => t.classList.contains("s"))).toEqual([false, false, true, true]);
  });

  it("the receipt outlines the surge dice", async () => {
    dice(7);
    render(<NeonShell />);
    await type("bs");
    await type("(dex, stealth)");
    expect(log().querySelectorAll(".rc .t.s")).toHaveLength(2);
  });
});
