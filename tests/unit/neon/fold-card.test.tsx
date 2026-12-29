import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const card = (name: string) => within(screen.getByRole("main")).getByRole("region", { name });
const heading = (name: string) => within(card(name)).getByRole("button", { name });

describe.each([
  ["Command Shortcuts", "Core", "kk.shortcuts", "Attributes use their first 3 letters", "for typing inside (pool)"],
  ["Command Key", "More", "kk.commandKey", "Dice Rolling", "every command, with examples"],
  ["Trait costs", "Advance", "kk.traitCosts", "new level × 10", "what each raise costs"],
])("%s folds (1.14)", (name, page, key, body, hint) => {
  it("starts open, folds to its heading, and remembers it on this device", async () => {
    const { unmount } = render(<NeonShell />);
    await go(page);
    expect(heading(name)).toHaveAttribute("aria-expanded", "true");
    expect(card(name)).toHaveTextContent(body);
    expect(card(name)).toHaveTextContent(hint);
    await userEvent.click(heading(name));
    expect(heading(name)).toHaveAttribute("aria-expanded", "false");
    expect(heading(name)).toHaveTextContent("▸");
    expect(card(name)).not.toHaveTextContent(body);
    expect(within(card(name)).getByRole("heading", { name })).toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe("closed");
    unmount();
    render(<NeonShell />);
    await go(page);
    expect(card(name)).not.toHaveTextContent(body);
    await userEvent.click(heading(name));
    expect(card(name)).toHaveTextContent(body);
    expect(localStorage.getItem(key)).toBe("open");
  });

  it("still folds when storage is blocked", async () => {
    render(<NeonShell />);
    await go(page);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await userEvent.click(heading(name));
    expect(card(name)).not.toHaveTextContent(body);
  });
});

it("folding one leaves the other open (1.14)", async () => {
  render(<NeonShell />);
  await userEvent.click(heading("Command Shortcuts"));
  await go("More");
  expect(heading("Command Key")).toHaveAttribute("aria-expanded", "true");
  await go("Core");
  expect(heading("Command Shortcuts")).toHaveAttribute("aria-expanded", "false");
});
