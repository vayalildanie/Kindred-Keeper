import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";
import { as104 } from "../sheet/open";

const EXTRAS = readFileSync(join(process.cwd(), "schema/sheet-fixtures/extras/input.yaml"), "utf8");

beforeEach(() => {
  localStorage.clear();
  // Before 1.05 the app started unlocked; these tests were written for that. Locked tests say so.
  localStorage.setItem("kk.locked", "0");
});

async function open(pageName: string) {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: pageName }));
  return screen.getByRole("main");
}

describe("Story page", () => {
  it("shows the story, convictions, advantages with origins and totals", async () => {
    seedMarguerite();
    const main = await open("Story");
    expect(within(main).getByRole("textbox", { name: "Concept" })).toHaveValue("Torch singer who never left the stage");
    expect(main).toHaveTextContent("Theo, my old pianist");
    expect(main).toHaveTextContent("No touchstone yet");
    expect(within(main).getByRole("region", { name: "Advantages" })).toHaveTextContent("7 dots");
    expect(within(main).getByRole("region", { name: "Flaws" })).toHaveTextContent("2 dots");
    expect(main).not.toHaveTextContent(/of [27] pts/);
    expect(main).toHaveTextContent("from predator type");
    expect(main).toHaveTextContent("Double-click or hold an advantage or flaw to change its name or dots.");
    expect(within(main).getByRole("textbox", { name: "Notes" })).toBeEnabled();
    expect(within(main).getByRole("combobox", { name: "Clan" })).toBeEnabled();
    expect(within(main).getByRole("textbox", { name: "Concept" })).toBeEnabled();
    expect(within(main).getByRole("textbox", { name: "Sire" })).toBeEnabled();
    expect(within(main).getByRole("textbox", { name: "Ambition" })).toBeEnabled();
    expect(within(main).getByRole("textbox", { name: "Desire" })).toBeEnabled();
    expect(within(main).getByRole("combobox", { name: "Predator Type" })).toBeEnabled();
    expect(within(main).queryByRole("button", { name: "Insert line break" })).toBeNull();
    expect(within(main).getByRole("button", { name: "Clear predator type" })).toBeInTheDocument();
    expect(within(main).getByRole("button", { name: "Remove Beautiful" })).toBeInTheDocument();
    expect(within(main).getByRole("button", { name: "Remove Herd" })).toBeInTheDocument();
    expect(within(main).getByRole("button", { name: "Remove Prey Exclusion (Mortals)" })).toBeInTheDocument();
  });

  it("locked Story has no Remove buttons; unlocked Remove confirms before deleting and updates the total", async () => {
    setLocked(true);
    seedMarguerite();
    const main = await open("Story");
    expect(within(main).queryByRole("button", { name: /^Remove / })).toBeNull();

    // Unlock
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));

    const story = screen.getByRole("main");
    await userEvent.click(within(story).getByRole("button", { name: "Remove Herd" }));
    const dlg = screen.getByRole("dialog", { name: "Remove Herd?" });
    expect(within(dlg).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(within(dlg).getByRole("button", { name: "Cancel" }));
    expect(within(story).getByRole("region", { name: "Advantages" })).toHaveTextContent("Herd");

    // Every dot counts, wherever it came from (1.14): Herd's 1 goes
    await userEvent.click(within(story).getByRole("button", { name: "Remove Herd" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Remove Herd?" })).getByRole("button", { name: "Remove" }));
    expect(within(story).getByRole("region", { name: "Advantages" })).not.toHaveTextContent("Herd");
    expect(within(story).getByRole("region", { name: "Advantages" })).toHaveTextContent("6 dots");

    // Remove bought Beautiful (2 dots) -> 4 left
    await userEvent.click(within(story).getByRole("button", { name: "Remove Beautiful" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Remove Beautiful?" })).getByRole("button", { name: "Remove" }));
    expect(within(story).getByRole("region", { name: "Advantages" })).toHaveTextContent("4 dots");

    // Remove Prey Exclusion (Mortals) (1 dot) -> 1 left
    await userEvent.click(within(story).getByRole("button", { name: "Remove Prey Exclusion (Mortals)" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Remove Prey Exclusion (Mortals)?" })).getByRole("button", { name: "Remove" }));
    expect(within(story).getByRole("region", { name: "Flaws" })).toHaveTextContent("1 dot");
  });

  it("shows extra sections as written", async () => {
    seedMarguerite(EXTRAS);
    const main = await open("Story");
    expect(within(main).getByRole("region", { name: "haven" })).toHaveTextContent("Loft above the bakery");
    expect(within(main).getByRole("textbox", { name: "Notes" })).toHaveValue("Two lines\nof notes\n");
  });
});

describe("Story clan chooser (v1.01)", () => {
  it("unlocked: choosing a clan writes it into the file and relights the app", async () => {
    const key = seedMarguerite();
    const main = await open("Story");
    const box = within(main).getByRole("combobox", { name: "Clan" });
    expect(box).toHaveValue("Toreador");
    await userEvent.selectOptions(box, "Brujah");
    expect(loadText(key)).toContain("clan: Brujah\n");
    expect(document.documentElement.dataset.clan).toBe("brujah");
    expect(screen.getByRole("banner")).toHaveTextContent("Brujah");
  });

  it("locked: the clan box can't be changed", async () => {
    setLocked(true);
    seedMarguerite();
    const main = await open("Story");
    expect(within(main).getByRole("combobox", { name: "Clan" })).toBeDisabled();
    expect(main).toHaveTextContent("Unlock editing on More to change the clan.");
  });

  it("keeps a clan the app doesn't know as the selected choice", async () => {
    seedMarguerite(as104("name: Odd\nclan: Salubri Antitribu\n"));
    const main = await open("Story");
    expect(within(main).getByRole("combobox", { name: "Clan" })).toHaveValue("Salubri Antitribu");
  });
});

describe("clan art follows the Story clan box", () => {
  const badge = () => (document.querySelector(".logo .mark") as HTMLElement).style.getPropertyValue("--mark");
  const railLogo = () => document.querySelector(".sig-logo") as HTMLElement;
  const railMark = () => (railLogo().querySelector(".mark") as HTMLElement).style.getPropertyValue("--mark");

  it("the header badge, rail logo, its size and the clan colour all switch with each choice", async () => {
    seedMarguerite();
    const main = await open("Story");
    const box = within(main).getByRole("combobox", { name: "Clan" });
    expect(badge()).toBe('url("/clan-art/toreador-icon.svg")');
    expect(railMark()).toBe('url("/clan-art/toreador-logo.svg")');
    const toreadorSize = railLogo().style.getPropertyValue("--lw");

    await userEvent.selectOptions(box, "Brujah");
    expect(badge()).toBe('url("/clan-art/brujah-icon.svg")');
    expect(railMark()).toBe('url("/clan-art/brujah-logo.svg")');
    expect(document.documentElement.dataset.clan).toBe("brujah");

    await userEvent.selectOptions(box, "Tzimisce");
    expect(badge()).toBe('url("/clan-art/tzimisce-icon.svg")');
    expect(railMark()).toBe('url("/clan-art/tzimisce-logo.svg")');
    expect(railLogo().style.getPropertyValue("--lw")).not.toBe(toreadorSize);
    expect(document.documentElement.dataset.clan).toBe("tzimisce");
    expect(screen.getByRole("banner")).toHaveTextContent("Tzimisce");
  });
});
