import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "@/components/shell/app-shell";
import { blankDocument } from "@/lib/progeny/document";
import { createCharacter, setActiveId } from "@/lib/storage/characters";

type Listener = (e: { matches: boolean }) => void;
let desktop = false;
let listeners: Listener[] = [];

beforeEach(() => {
  localStorage.clear();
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-clan");
});

function seedClan(clan: string) {
  setActiveId(createCharacter({ ...blankDocument(), clan }));
}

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
    seedClan("Ventrue");
    const { unmount } = render(<AppShell />);
    expect(document.documentElement.dataset.clan).toBe("ventrue");
    unmount();
    expect(document.documentElement.hasAttribute("data-clan")).toBe(false);
  });

  it("portalled Roll sheet sits under the clan-marked <html>", async () => {
    seedClan("Gangrel");
    render(<AppShell />);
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

  it("shows the saved character's name", () => {
    setActiveId(createCharacter({ ...blankDocument(), name: "Marisol" }));
    render(<AppShell />);
    expect(screen.getAllByText("Marisol").length).toBeGreaterThan(0);
  });

  it("warns when an edit cannot be saved, through an already-mounted live region", async () => {
    render(<AppShell />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 3" }));
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Not saved — storage unavailable");
    expect(screen.getByRole("group", { name: "Strength 3 of 5" })).toBeInTheDocument();
  });

  it("warns when storage cannot hold a new character, and edits still work (R-D15)", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    render(<AppShell />);
    expect(screen.getByRole("status")).toHaveTextContent("Not saved — storage unavailable");
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 2" }));
    expect(screen.getByRole("group", { name: "Strength 2 of 5" })).toBeInTheDocument();
  });
});

describe("AppShell: Characters menu", () => {
  it("opens the Characters sheet from the header on desktop", async () => {
    setActiveId(createCharacter({ ...blankDocument(), name: "Marisol" }));
    render(<AppShell />);
    const button = within(screen.getByRole("banner")).getByRole("button", { name: /^Characters/ });
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveTextContent("Marisol");
    await userEvent.click(button);
    const dialog = await screen.findByRole("dialog", { name: "Characters" });
    expect(within(dialog).getByRole("button", { name: "Marisol" })).toHaveAttribute("aria-current", "true");
  });

  it("opens the Characters sheet from More on phones", async () => {
    render(<AppShell />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: "More" }));
    const more = await screen.findByRole("dialog", { name: "More" });
    await userEvent.click(within(more).getByRole("button", { name: "Characters" }));
    expect(await screen.findByRole("dialog", { name: "Characters" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "More" })).not.toBeInTheDocument());
  });

  it("switching character in the sheet updates the Core screen", async () => {
    const a = createCharacter({ ...blankDocument(), name: "Ana" });
    createCharacter({ ...blankDocument(), name: "Ben", attributes: { ...blankDocument().attributes, strength: 4 } });
    setActiveId(a);
    render(<AppShell />);
    expect(screen.getByRole("group", { name: "Strength 1 of 5" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: /^Characters/ }));
    await userEvent.click(within(await screen.findByRole("dialog", { name: "Characters" })).getByRole("button", { name: "Ben" }));
    expect(await screen.findByRole("group", { name: "Strength 4 of 5" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByRole("button", { name: /^Characters/ })).toHaveTextContent("Ben");
  });
});
