import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

beforeEach(() => localStorage.clear());

const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const card = (name = "Generation") => within(screen.getByRole("main")).getByRole("region", { name });
const list = () => within(card()).queryByRole<HTMLSelectElement>("combobox", { name: "Generation" });
const options = () => [...list()!.options].map((o) => o.text);

/** Powers for Marguerite with another clan, generation ("" for none) and Blood Potency. */
async function powers({ mode = "editing", clan = "Toreador", gen = "10", bp = "1" }: { mode?: "locked" | "editing" | "spending"; clan?: string; gen?: string; bp?: string } = {}) {
  setLocked(mode === "locked");
  seedMarguerite(MARGUERITE.replace("clan: Toreador", `clan: ${clan}`).replace("generation: 12", `generation: ${gen}`).replace("blood_potency: 1", `blood_potency: ${bp}`));
  render(<NeonShell />);
  if (mode === "spending") {
    await go("Advance");
    await userEvent.click(screen.getByRole("button", { name: "Spend experience" }));
  }
  await go("Powers");
}

describe("the Generation card on Powers (1.14)", () => {
  it("locked: the generation and what it allows", async () => {
    await powers({ mode: "locked" });
    expect(card()).toHaveTextContent("10th");
    expect(card()).toHaveTextContent("Blood Potency 1 to 4");
    expect(list()).toBeNull();
  });

  it("not set, and a thin-blood, say so", async () => {
    await powers({ mode: "locked", gen: "" });
    expect(card()).toHaveTextContent("Not set");
    expect(card()).toHaveTextContent("Blood Potency has no limit until a generation is set.");
  });

  it("a thin-blood", async () => {
    await powers({ mode: "locked", clan: "Thin-blood", gen: "15", bp: "0" });
    expect(card()).toHaveTextContent("15th");
    expect(card()).toHaveTextContent("Thin-bloods always have Blood Potency 0.");
  });

  it("editing: the list, by name only, and choosing one", async () => {
    await powers();
    expect(options()).toHaveLength(14);
    expect(options()).toEqual(["Not set", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th", "13th", "14th", "15th", "16th"]);
    expect(list()).toHaveValue("10");
    await userEvent.selectOptions(list()!, "8");
    expect(card()).toHaveTextContent("Blood Potency 2 to 6");
    expect(card("Blood Potency").querySelector(".huge")).toHaveTextContent(/^2$/);
    await userEvent.selectOptions(list()!, "Not set");
    expect(list()).toHaveValue("");
  });

  it("editing a thin-blood: 14th to 16th, and an older one as written", async () => {
    await powers({ clan: "Thin-blood", gen: "12", bp: "0" });
    expect(options()).toEqual(["Not set", "12th · outside the thin-blood range", "14th", "15th", "16th"]);
    expect(list()).toHaveValue("12");
    await userEvent.selectOptions(list()!, "15");
    expect(options()).toEqual(["Not set", "14th", "15th", "16th"]);
  });

  it("spending: fixed, and says why", async () => {
    await powers({ mode: "spending" });
    expect(list()).toBeNull();
    expect(card()).toHaveTextContent("Finish spending experience to change generation.");
  });
});

describe("Blood Potency keeps to the generation (1.14)", () => {
  const button = (name: string) => within(card("Blood Potency")).getByRole("button", { name });
  it("at the top, Raise is off and a line says why", async () => {
    await powers({ bp: "3" });
    expect(card("Blood Potency")).not.toHaveTextContent("the most for");
    await userEvent.click(button("Raise Blood Potency"));
    expect(button("Raise Blood Potency")).toHaveAttribute("aria-disabled", "true");
    expect(button("Lower Blood Potency")).toHaveAttribute("aria-disabled", "false");
    expect(card("Blood Potency")).toHaveTextContent("4 is the most for 10th generation.");
  });
  it("the keyboard keeps its place at the limit, and pressing again does nothing", async () => {
    await powers({ bp: "3" });
    button("Raise Blood Potency").focus();
    await userEvent.keyboard("{Enter}{Enter}{Enter}");
    expect(button("Raise Blood Potency")).toHaveFocus();
    expect(button("Raise Blood Potency")).toHaveAttribute("aria-disabled", "true");
    expect(card("Blood Potency").querySelector(".huge")).toHaveTextContent(/^4$/);
    button("Lower Blood Potency").focus();
    await userEvent.keyboard("{Enter}{Enter}{Enter}{Enter}{Enter}");
    expect(button("Lower Blood Potency")).toHaveFocus();
    expect(card("Blood Potency").querySelector(".huge")).toHaveTextContent(/^1$/);
  });
  it("at the bottom, Lower is off", async () => {
    await powers();
    expect(button("Lower Blood Potency")).toHaveAttribute("aria-disabled", "true");
  });
  it("above the limit, only down", async () => {
    await powers({ gen: "13", bp: "5" });
    expect(button("Raise Blood Potency")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button("Lower Blood Potency"));
    expect(card("Blood Potency").querySelector(".huge")).toHaveTextContent(/^4$/);
  });
  it("a thin-blood stays at 0", async () => {
    await powers({ clan: "Thin-blood", gen: "15", bp: "0" });
    expect(button("Raise Blood Potency")).toHaveAttribute("aria-disabled", "true");
    expect(button("Lower Blood Potency")).toHaveAttribute("aria-disabled", "true");
    expect(card("Blood Potency")).toHaveTextContent("Thin-bloods stay at 0.");
  });
  it("locked: no line", async () => {
    await powers({ mode: "locked", bp: "4" });
    expect(card("Blood Potency")).not.toHaveTextContent("the most for");
  });
});
