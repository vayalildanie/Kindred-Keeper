import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

const EXTRAS = readFileSync(join(process.cwd(), "schema/sheet-fixtures/extras/input.yaml"), "utf8");

beforeEach(() => localStorage.clear());

async function open(pageName: string) {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: pageName }));
  return screen.getByRole("main");
}

describe("Powers page", () => {
  it("lists disciplines, powers, the out-of-clan badge and Blood Potency effects", async () => {
    seedMarguerite();
    const main = await open("Powers");
    const obfuscate = within(main).getByRole("region", { name: "Obfuscate" });
    expect(obfuscate).toHaveTextContent("Out of clan");
    expect(within(main).getByRole("region", { name: "Presence" })).not.toHaveTextContent("Out of clan");
    expect(within(main).getByRole("region", { name: "Presence" })).toHaveTextContent(/Lingering Kiss\s*·\s*level 2/);
    expect(within(main).getByRole("region", { name: "Blood Potency" })).toHaveTextContent("Blood surge +2 dice");
    expect(main).toHaveTextContent("From your file");
    expect(main).toHaveTextContent("To change these: Export, edit in a text editor, Import.");
    expect(within(main).queryAllByRole("button")).toEqual([]);
  });

  it("notes on the file appear when there are warnings", async () => {
    seedMarguerite();
    const main = await open("Powers");
    expect(within(main).getByRole("region", { name: "Notes on your file" })).toHaveTextContent("Obfuscate is out of clan");
  });
});

describe("Story page", () => {
  it("shows the story, convictions, advantages with origins and budgets", async () => {
    seedMarguerite();
    const main = await open("Story");
    expect(main).toHaveTextContent("Torch singer who never left the stage");
    expect(main).toHaveTextContent("Theo, my old pianist");
    expect(main).toHaveTextContent("No touchstone yet");
    expect(within(main).getByRole("region", { name: "Advantages" })).toHaveTextContent("6 of 7");
    expect(within(main).getByRole("region", { name: "Flaws" })).toHaveTextContent("2 of 2");
    expect(main).toHaveTextContent("from predator type");
    expect(main).toHaveTextContent("To change these: Export, edit in a text editor, Import.");
    expect(within(main).queryAllByRole("button")).toEqual([]);
  });

  it("shows extra sections as written", async () => {
    seedMarguerite(EXTRAS);
    const main = await open("Story");
    expect(within(main).getByRole("region", { name: "haven" })).toHaveTextContent("Loft above the bakery");
    expect(within(main).getByRole("region", { name: "notes" })).toHaveTextContent("Two lines of notes");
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
    seedMarguerite("name: Odd\nclan: Salubri Antitribu\n");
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
