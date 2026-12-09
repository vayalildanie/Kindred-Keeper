import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

// Marguerite: Blood Potency 1 (mend heals 1, surge +2), Hunger 2, Health 1 superficial, Willpower 1 superficial.
let key = "";
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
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
const hungerIs = (n: number) => expect(screen.getByLabelText(`Hunger ${n} of 5`)).toBeInTheDocument();
const superficial = (track: "Health" | "Willpower") => screen.queryAllByLabelText(new RegExp(`^${track} box \\d+: superficial`)).length;

describe("mend and rest in play (v1.02)", () => {
  it("undo of mend gives back both the Hunger and the damage, exactly", async () => {
    const original = localStorage.getItem(key);
    dice(1);
    render(<NeonShell />);
    await type("mend");
    hungerIs(3);
    expect(superficial("Health")).toBe(0);
    await type("undo");
    hungerIs(2);
    expect(superficial("Health")).toBe(1);
    expect(localStorage.getItem(key)).toBe(original);
  });

  it("reroll of mend rolls again from the same Hunger and damage", async () => {
    dice(1);
    render(<NeonShell />);
    await type("mend");
    await type("rr");
    hungerIs(3);
    expect(superficial("Health")).toBe(0);
    expect(log().textContent!.match(/Mend: rolled/g)).toHaveLength(1);
    expect(log()).toHaveTextContent("Reroll. Mend: rolled 1.");
  });

  it("rest recovers Willpower, and reroll after it points to undo", async () => {
    render(<NeonShell />);
    await type("rest");
    expect(superficial("Willpower")).toBe(0);
    await type("rr");
    expect(log()).toHaveTextContent('Nothing to reroll: the last command was "rest". Use undo to take it back');
    await type("u");
    expect(superficial("Willpower")).toBe(1);
  });

  it("mend works while editing is locked", async () => {
    setLocked(true);
    dice(8);
    render(<NeonShell />);
    await type("mend");
    expect(superficial("Health")).toBe(0);
  });

  it("a waiting Blood Surge survives a mend", async () => {
    dice(8);
    render(<NeonShell />);
    await type("bs");
    await type("mend");
    await type("(dex, stealth)");
    expect(Number(log().querySelector(".rc-pool b")!.textContent)).toBe(7);
  });
});
