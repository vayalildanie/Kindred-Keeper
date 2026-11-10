import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "@/components/shell/app-shell";
import { blankCharacter } from "@/lib/character/blank";

type Listener = (e: { matches: boolean }) => void;
let desktop = false;
let listeners: Listener[] = [];

beforeEach(() => {
  desktop = false;
  listeners = [];
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        return desktop;
      },
      media: query,
      addEventListener: (_: string, l: Listener) => listeners.push(l),
      removeEventListener: (_: string, l: Listener) => (listeners = listeners.filter((x) => x !== l)),
    })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-clan");
});

function crossTo(matches: boolean) {
  desktop = matches;
  act(() => listeners.forEach((l) => l({ matches })));
}

describe("AppShell", () => {
  it("has a page heading", () => {
    render(<AppShell />);
    expect(screen.getByRole("heading", { level: 1, name: "KindredKeeper" })).toBeInTheDocument();
  });

  it("marks the active section in a nav landmark (R14)", async () => {
    render(<AppShell />);
    const nav = screen.getByRole("navigation", { name: "Sheet sections" });
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Core" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(within(nav).getByRole("button", { name: "Powers" }));
    expect(within(nav).getByRole("button", { name: "Powers" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("button", { name: "Core" })).not.toHaveAttribute("aria-current");
  });

  it("puts the clan on <html> so portalled sheets inherit it, and cleans up", () => {
    const { unmount } = render(<AppShell initial={{ ...blankCharacter(), clan: "ventrue" }} />);
    expect(document.documentElement.dataset.clan).toBe("ventrue");
    unmount();
    expect(document.documentElement.hasAttribute("data-clan")).toBe(false);
  });

  it("portalled Roll sheet sits under the clan-marked <html>", async () => {
    render(<AppShell initial={{ ...blankCharacter(), clan: "gangrel" }} />);
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Roll" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.closest("[data-clan]")?.getAttribute("data-clan")).toBe("gangrel");
  });

  it("leaves no active section when Roll is open and the viewport grows to desktop", async () => {
    render(<AppShell />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: "Roll" }));
    expect(screen.getByRole("heading", { name: "Roll", level: 2 })).toBeInTheDocument();
    crossTo(true);
    const nav = screen.getByRole("navigation", { name: "Sheet sections" });
    expect(within(nav).getByRole("button", { name: "Core" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Attributes" })).toBeInTheDocument();
  });

  it("keeps Roll when staying on a phone", async () => {
    render(<AppShell />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: "Roll" }));
    crossTo(false);
    expect(screen.getByRole("heading", { name: "Roll", level: 2 })).toBeInTheDocument();
  });
});
