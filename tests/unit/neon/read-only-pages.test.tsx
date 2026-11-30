import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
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
