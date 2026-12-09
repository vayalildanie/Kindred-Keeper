import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

// Marguerite has Hunger 2, so a pool of 5 is 3 normal dice and 2 Hunger dice.
beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
const log = () => screen.getByRole("complementary", { name: "Roll results" });
const dice = (face: number) =>
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = face - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
/** data-face of each tile in the newest full receipt. */
const faces = () => [...log().querySelector("article.rc .tiles")!.querySelectorAll(".t")].map((t) => t.getAttribute("data-face"));
const app = () => document.querySelector(".app") as HTMLElement;

describe("dice symbols (More → Settings)", () => {
  it("marks every tile with its face: tens are crits and messy crits", async () => {
    localStorage.setItem("kk.diceSymbols", "on");
    dice(10);
    render(<NeonShell />);
    await type("(5)");
    expect(faces()).toEqual(["crit", "crit", "crit", "messy", "messy"]);
    expect(app()).toHaveClass("dsym");
  });

  it("ones are blank on normal dice and skulls on Hunger dice; sixes are ankhs", async () => {
    localStorage.setItem("kk.diceSymbols", "on");
    const spy = dice(1);
    render(<NeonShell />);
    await type("(5)");
    expect(faces()).toEqual(["blank", "blank", "blank", "bestial", "bestial"]);
    spy.mockRestore();
    dice(6);
    await type("(5)");
    expect(faces()).toEqual(["success", "success", "success", "success", "success"]);
  });

  it("is off by default: no dsym class and the numbers show", async () => {
    dice(7);
    render(<NeonShell />);
    await type("(5)");
    expect(app()).not.toHaveClass("dsym");
    expect(log().querySelector("article.rc .tiles")).toHaveTextContent("7");
  });

  it("the app root carries the symbol URLs for the masks", () => {
    render(<NeonShell />);
    expect(app().style.getPropertyValue("--die-success")).toBe('url("/dice-art/success.svg")');
  });

  it("keeps the die numbers for Willpower picks and the spoken values (Review Focus 3)", async () => {
    localStorage.setItem("kk.diceSymbols", "on");
    dice(3);
    render(<NeonShell />);
    await type("(5)");
    await type("willpower 1");
    const tiles = log().querySelector("article.rc .tiles")!;
    expect([...tiles.querySelectorAll(".t small")].map((s) => s.textContent)).toEqual(["1", "2", "3"]);
    expect(within(log()).getAllByRole("img", { name: /^Normal dice: 1 is \d/ }).length).toBeGreaterThan(0);
  });

  it("Rouse dice show an ankh for 6+ and blank below", async () => {
    localStorage.setItem("kk.diceSymbols", "on");
    dice(7);
    render(<NeonShell />);
    await type("rouse");
    expect(faces()).toEqual(["success"]);
  });
});
