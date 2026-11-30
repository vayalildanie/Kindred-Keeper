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

describe("undo and reroll (v1.01)", () => {
  const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
  const log = () => screen.getByRole("complementary", { name: "Roll results" });
  /** Every d10 comes up as `face`. */
  const faces = (face: number) =>
    ((a: Uint32Array) => {
      a[0] = face - 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues;
  const dice = (face: number) => vi.spyOn(crypto, "getRandomValues").mockImplementation(faces(face));

  it("undo rolls back a Rouse check: Hunger returns and its receipt goes", async () => {
    const key = localStorage.getItem("kk.sheet.active")!;
    const before = localStorage.getItem(key);
    dice(1);
    render(<NeonShell />);
    await type("rouse");
    expect(screen.getByLabelText("Hunger 3 of 5")).toBeInTheDocument();
    await type("undo");
    expect(screen.getByLabelText("Hunger 2 of 5")).toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe(before);
    expect(log()).not.toHaveTextContent("Rouse check");
    expect(log()).toHaveTextContent("Undid rouse");
  });

  it("undo steps back over several commands, newest first", async () => {
    render(<NeonShell />);
    await type("hunger 4");
    await type("dmg 1");
    await type("undo");
    await type("undo");
    expect(screen.getByLabelText("Hunger 2 of 5")).toBeInTheDocument();
    await type("undo");
    expect(log()).toHaveTextContent("Nothing to undo");
  });

  it("a tap on the sheet after a command stops undo from overwriting it", async () => {
    render(<NeonShell />);
    await type("hunger 4");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Set Hunger to 1" }));
    await type("undo");
    expect(screen.getByLabelText("Hunger 1 of 5")).toBeInTheDocument();
    expect(log()).toHaveTextContent("changed since");
  });

  it("reroll undoes the last Rouse and runs it again from the same Hunger", async () => {
    const spy = dice(1);
    render(<NeonShell />);
    await type("rouse");
    expect(screen.getByLabelText("Hunger 3 of 5")).toBeInTheDocument();
    spy.mockImplementation(faces(10));
    await type("reroll");
    expect(screen.getByLabelText("Hunger 2 of 5")).toBeInTheDocument();
    expect(log()).toHaveTextContent("rolled 10");
    expect(log()).not.toHaveTextContent("rolled 1.");
  });

  it("reroll runs a dice pool again and replaces its receipt", async () => {
    dice(10);
    render(<NeonShell />);
    await type("6");
    await type("reroll");
    expect(log().textContent!.match(/› 6/g)).toHaveLength(1);
    expect(log()).toHaveTextContent("Reroll.");
  });

  it("reroll after a non-roll says to use undo", async () => {
    render(<NeonShell />);
    await type("hunger 4");
    await type("reroll");
    expect(log()).toHaveTextContent("Nothing to reroll");
    expect(screen.getByLabelText("Hunger 4 of 5")).toBeInTheDocument();
  });
});

describe("collapsible receipts", () => {
  const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
  const main = () => screen.getByRole("main");
  const panel = () => screen.getByRole("complementary", { name: "Roll results" });

  it("the phone receipts block on Core folds to the newest result's one line", async () => {
    render(<NeonShell />);
    await type("6");
    await type("hunger 3");
    const toggle = within(main()).getByRole("button", { name: "Receipts" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(main().querySelector(".latest .rc")).not.toBeNull();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(main().querySelector(".latest .rc")).toBeNull();
    expect(main().querySelectorAll(".latest .mini")).toHaveLength(1);
    expect(main().querySelector(".latest")).toHaveTextContent("Hunger 3");
  });

  it("folds the side panel too, keeps the newest line, and remembers the choice", async () => {
    const { unmount } = render(<NeonShell />);
    await type("6");
    await type("hunger 3");
    await userEvent.click(within(panel()).getByRole("button", { name: "Receipts" }));
    expect(within(panel()).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "false");
    expect(panel().querySelector(".rc")).toBeNull();
    expect(panel().querySelectorAll(".mini")).toHaveLength(1);
    expect(panel()).not.toHaveTextContent("Press / to focus");
    expect(within(main()).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "false");
    unmount();
    render(<NeonShell />);
    expect(within(panel()).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(within(panel()).getByRole("button", { name: "Receipts" }));
    expect(localStorage.getItem("kk.receipts")).toBe("open");
  });

  it("folded with no rolls yet, Core shows only the slim heading", async () => {
    localStorage.setItem("kk.receipts", "closed");
    render(<NeonShell />);
    expect(within(main()).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "false");
    expect(main()).not.toHaveTextContent("Or tap a chip above the command bar.");
  });
});

describe("folded receipts: desktop hides the column until a command runs, phones stay folded", () => {
  const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
  const panel = () => screen.getByRole("complementary", { name: "Roll results" });
  const app = () => document.querySelector(".app") as HTMLElement;
  /** Pretend the screen is wide (side column shown) or a phone. */
  const screenIs = (wide: boolean) =>
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: wide && q.includes("min-width"), media: q, addEventListener() {}, removeEventListener() {} }));
  afterEach(() => vi.unstubAllGlobals());

  it("desktop: folding hides the whole column; running a command brings it back", async () => {
    screenIs(true);
    render(<NeonShell />);
    await userEvent.click(within(panel()).getByRole("button", { name: "Receipts" }));
    expect(app()).toHaveClass("rfold");
    expect(screen.getByRole("button", { name: "Show receipts" })).toBeInTheDocument();
    await type("6");
    expect(app()).not.toHaveClass("rfold");
    expect(within(panel()).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("button", { name: "Show receipts" })).toBeNull();
  });

  it("desktop: a chip also brings the column back", async () => {
    screenIs(true);
    render(<NeonShell />);
    await userEvent.click(within(panel()).getByRole("button", { name: "Receipts" }));
    expect(app()).toHaveClass("rfold");
    await userEvent.click(screen.getAllByRole("button", { name: "Rouse" })[0]);
    expect(app()).not.toHaveClass("rfold");
  });

  it("desktop: the Show receipts tab reopens the column without rolling", async () => {
    screenIs(true);
    render(<NeonShell />);
    await userEvent.click(within(panel()).getByRole("button", { name: "Receipts" }));
    await userEvent.click(screen.getByRole("button", { name: "Show receipts" }));
    expect(app()).not.toHaveClass("rfold");
  });

  it("phone: running a command keeps the receipts folded", async () => {
    screenIs(false);
    render(<NeonShell />);
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Receipts" }));
    await type("6");
    expect(within(screen.getByRole("main")).getByRole("button", { name: "Receipts" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("undo and reroll: chains and locks (review follow-up)", () => {
  const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
  const log = () => screen.getByRole("complementary", { name: "Roll results" });
  const faces = (face: number) =>
    ((a: Uint32Array) => {
      a[0] = face - 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues;

  it("reroll twice in a row keeps starting from the same Hunger, and undo then takes the reroll back", async () => {
    const key = localStorage.getItem("kk.sheet.active")!;
    const original = localStorage.getItem(key);
    vi.spyOn(crypto, "getRandomValues").mockImplementation(faces(1));
    render(<NeonShell />);
    await type("rouse");
    await type("reroll");
    await type("reroll");
    expect(screen.getByLabelText("Hunger 3 of 5")).toBeInTheDocument();
    expect(log().textContent!.match(/Rouse check/g)).toHaveLength(1);
    await type("undo");
    expect(screen.getByLabelText("Hunger 2 of 5")).toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe(original);
  });

  it("undo of a roll also takes it back as the target of a Willpower re-roll", async () => {
    render(<NeonShell />);
    await type("6");
    await type("undo");
    await type("wp reroll");
    expect(log()).toHaveTextContent("Nothing to re-roll yet");
  });

  it("while locked, undo won't take back an experience change", async () => {
    const key = localStorage.getItem("kk.sheet.active")!;
    render(<NeonShell />);
    await type("xp +3");
    expect(localStorage.getItem(key)).toContain("earned: 18");
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await type("undo");
    expect(localStorage.getItem(key)).toContain("earned: 18");
    expect(log()).toHaveTextContent("Unlock editing");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await type("undo");
    expect(localStorage.getItem(key)).toContain("earned: 15");
  });
});
