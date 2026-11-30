import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const preview = () => screen.getByTestId("dice-preview");

describe("NeonShell", () => {
  it("shows the character, sets the clan on <html> and switches pages", async () => {
    render(<NeonShell />);
    expect(screen.getByText("Marguerite Vale")).toBeInTheDocument();
    expect(document.documentElement.dataset.clan).toBe("toreador");
    const nav = screen.getByRole("navigation", { name: "Pages" });
    for (const p of ["Core", "Powers", "Story", "Advance", "More"]) expect(within(nav).getByRole("button", { name: p })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Core" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(within(nav).getByRole("button", { name: "Story" }));
    expect(within(nav).getByRole("button", { name: "Story" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { level: 2, name: "Story" })).toBeInTheDocument();
  });
});

describe("clan badge", () => {
  it("shows the clan's traced symbol in place of KK", () => {
    render(<NeonShell />);
    const badge = document.querySelector(".logo") as HTMLElement;
    expect(badge).not.toHaveTextContent("KK");
    const mark = badge.querySelector(".mark") as HTMLElement;
    expect(mark.style.getPropertyValue("--mark")).toBe('url("/clan-art/toreador-icon.svg")');
  });

  it("loads the symbol from under the GitHub Pages sub-path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
    render(<NeonShell />);
    const mark = document.querySelector(".logo .mark") as HTMLElement;
    expect(mark.style.getPropertyValue("--mark")).toBe('url("/Kindred-Keeper/clan-art/toreador-icon.svg")');
    vi.unstubAllEnvs();
  });

  it("keeps KK for a clan the app doesn't know", () => {
    localStorage.clear();
    seedMarguerite("name: Odd\nclan: Salubri Antitribu\n");
    render(<NeonShell />);
    const badge = document.querySelector(".logo") as HTMLElement;
    expect(badge).toHaveTextContent("KK");
    expect(badge.querySelector(".mark")).toBeNull();
  });
});

describe("dev clan preview bar", () => {
  it("previews another clan's colours and art without changing the file", async () => {
    const before = localStorage.getItem(localStorage.getItem("kk.sheet.active")!);
    render(<NeonShell />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Preview clan" }), "ventrue");
    expect(document.documentElement.dataset.clan).toBe("ventrue");
    const mark = document.querySelector(".logo .mark") as HTMLElement;
    expect(mark.style.getPropertyValue("--mark")).toBe('url("/clan-art/ventrue-icon.svg")');
    expect(localStorage.getItem(localStorage.getItem("kk.sheet.active")!)).toBe(before);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Preview clan" }), "");
    expect(document.documentElement.dataset.clan).toBe("toreador");
  });
});

describe("rail clan logo", () => {
  it("shows the clan's logo in place of Open all night", () => {
    render(<NeonShell />);
    const sig = document.querySelector(".sig") as HTMLElement;
    expect(sig).not.toHaveTextContent(/open all night/i);
    const mark = sig.querySelector(".mark") as HTMLElement;
    expect(mark.style.getPropertyValue("--mark")).toBe('url("/clan-art/toreador-logo.svg")');
  });

  it("keeps Open all night for a clan the app doesn't know", () => {
    localStorage.clear();
    seedMarguerite("name: Odd\nclan: Salubri Antitribu\n");
    render(<NeonShell />);
    expect(document.querySelector(".sig")).toHaveTextContent(/open all night/i);
  });
});

describe("command bar and dice preview", () => {
  it("previews the pool split by Hunger while typing", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "dex + stealth");
    expect(preview()).toHaveClass("on");
    expect(within(preview()).getAllByTestId("die-normal")).toHaveLength(3);
    expect(within(preview()).getAllByTestId("die-hunger")).toHaveLength(2);
    expect(preview()).toHaveTextContent("2 Hunger dice");
  });

  it("shows no preview for non-rolls or unknown names", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "rouse");
    expect(preview()).not.toHaveClass("on");
    await userEvent.clear(input());
    await userEvent.type(input(), "dex + hack");
    expect(preview()).not.toHaveClass("on");
  });

  it("Enter runs the command, prints receipt 1 and hides the preview", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "dex + stealth{Enter}");
    expect(input()).toHaveValue("");
    expect(preview()).not.toHaveClass("on");
    const log = screen.getByRole("complementary", { name: "Roll results" });
    expect(within(log).getByText(/No\.0001/)).toBeInTheDocument();
  });

  it("ArrowUp brings back the last command; Tab completes", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "help{Enter}");
    await userEvent.type(input(), "{ArrowUp}");
    expect(input()).toHaveValue("help");
    await userEvent.clear(input());
    await userEvent.type(input(), "dex + stea{Tab}");
    expect(input()).toHaveValue("dex + stealth");
  });

  it("/ focuses the command line", () => {
    render(<NeonShell />);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(input()).toHaveFocus();
  });

  it("a one-tap chip runs at once and flashes the pool for 900ms", () => {
    vi.useFakeTimers();
    render(<NeonShell />);
    fireEvent.click(screen.getByRole("button", { name: "dex + stealth" }));
    expect(preview()).toHaveClass("on");
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("No.0001");
    act(() => vi.advanceTimersByTime(950));
    expect(preview()).not.toHaveClass("on");
  });

  it("a command that changes Hunger updates the header meter", async () => {
    render(<NeonShell />);
    await userEvent.type(input(), "hunger 4{Enter}");
    expect(screen.getByLabelText("Hunger 4 of 5")).toBeInTheDocument();
  });
});

describe("commands on a value in an unexpected shape (final review I2)", () => {
  it("gives an error receipt, not a silent failure", async () => {
    localStorage.clear();
    seedMarguerite("name: Odd\nclan: Brujah\ntracking:\n  hunger: { now: 2 }\n");
    render(<NeonShell />);
    await userEvent.type(input(), "hunger 3{Enter}");
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent(/can't change/i);
  });
});
