import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => vi.restoreAllMocks());

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Command line for rolls and commands" });
const preview = () => screen.getByTestId("dice-preview");
const clear = () => screen.getByRole("button", { name: "Clear the command line" });
const move = (clientX: number, clientY: number, pointerType = "mouse") => fireEvent.pointerMove(document.body, { clientX, clientY, pointerType });

/** The app with a roll typed, and its pop-up at 100,100 to 400,300. */
async function typed(line = "(dex, stealth)") {
  render(<NeonShell />);
  vi.spyOn(preview(), "getBoundingClientRect").mockReturnValue(new DOMRect(100, 100, 300, 200));
  await userEvent.type(input(), line);
}

describe("the × on About to roll (v1.12)", () => {
  it("shows only while a mouse is over the pop-up", async () => {
    await typed();
    expect(clear()).not.toHaveClass("near");
    move(250, 200);
    expect(clear()).toHaveClass("near");
    move(250, 330);
    expect(clear()).not.toHaveClass("near");
    move(250, 200, "touch");
    expect(clear()).not.toHaveClass("near");
  });

  it("reaches over the pop-up's corner, where the × sits", async () => {
    await typed();
    move(411, 89);
    expect(clear()).toHaveClass("near");
    move(420, 89);
    expect(clear()).not.toHaveClass("near");
  });

  it("goes away when the mouse leaves the window", async () => {
    await typed();
    move(250, 200);
    fireEvent.pointerLeave(document.documentElement, { pointerType: "mouse" });
    expect(clear()).not.toHaveClass("near");
  });

  it("clears the line, closes the pop-up and keeps the line focused", async () => {
    await typed();
    move(250, 200);
    await userEvent.click(clear());
    expect(input()).toHaveValue("");
    expect(input()).toHaveFocus();
    expect(preview()).not.toHaveClass("on");
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("No receipts yet.");
  });

  it("is there for a Willpower line too", async () => {
    await typed("willpower");
    expect(clear()).toBeInTheDocument();
  });

  it("isn't on the Rolling flash", async () => {
    render(<NeonShell />);
    await userEvent.click(screen.getByRole("button", { name: "(dex, stealth)" }));
    expect(preview()).toHaveTextContent("Rolling");
    expect(screen.queryByRole("button", { name: "Clear the command line" })).toBeNull();
  });
});
