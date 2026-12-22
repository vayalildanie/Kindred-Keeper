import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const arrow = () => screen.getByRole("button", { name: "Page names" });
const app = () => document.querySelector(".app")!;

describe("the folding left column (v1.10)", () => {
  it("starts open, folds, and remembers it on this device", async () => {
    const { unmount } = render(<NeonShell />);
    expect(arrow()).toHaveAttribute("aria-expanded", "true");
    expect(app()).not.toHaveClass("nfold");
    await userEvent.click(arrow());
    expect(app()).toHaveClass("nfold");
    expect(localStorage.getItem("kk.rail")).toBe("closed");
    unmount();
    render(<NeonShell />);
    expect(arrow()).toHaveAttribute("aria-expanded", "false");
    expect(app()).toHaveClass("nfold");
    await userEvent.click(arrow());
    expect(app()).not.toHaveClass("nfold");
    expect(localStorage.getItem("kk.rail")).toBe("open");
  });

  it("folded, every page still has its name and opens", async () => {
    localStorage.setItem("kk.rail", "closed");
    render(<NeonShell />);
    const nav = screen.getByRole("navigation", { name: "Pages" });
    for (const name of ["Core", "Powers", "Story", "Advance", "More"]) {
      await userEvent.click(within(nav).getByRole("button", { name }));
      expect(within(nav).getByRole("button", { name })).toHaveAttribute("aria-current", "page");
    }
  });

  it("still folds when storage is blocked", async () => {
    render(<NeonShell />);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await userEvent.click(arrow());
    expect(app()).toHaveClass("nfold");
  });
});
