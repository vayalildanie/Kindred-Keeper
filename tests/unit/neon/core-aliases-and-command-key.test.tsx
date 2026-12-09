import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { CREDITS } from "@/config/site";
import { ATTRIBUTE_ALIASES, SKILL_ALIASES } from "@/lib/rules/aliases";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});

const main = () => screen.getByRole("main");

async function openMore() {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "More" }));
  return main();
}

describe("Core page: Aliases reference card and mobile empty-receipt hint (v1.07)", () => {
  it("updates the mobile empty-receipt card hint to v1.07 syntax", () => {
    render(<NeonShell />);
    const latest = within(main()).getByRole("region", { name: "Latest receipts" });
    expect(latest).toHaveTextContent("try: (dex, stealth) diff 3 · bs · rouse · help");
    expect(latest).not.toHaveTextContent("dex + stealth");
  });

  it("renders the Aliases card at the very bottom of Core (directly after Skills)", () => {
    render(<NeonShell />);
    const skills = within(main()).getByRole("heading", { name: "Skills" }).closest("section");
    const aliases = within(main()).getByRole("region", { name: "Aliases" });
    expect(skills).not.toBeNull();
    expect(skills!.nextElementSibling).toBe(aliases);
    expect(aliases.nextElementSibling).toBeNull();
  });

  it("lists all 9 ATTRIBUTE_ALIASES grouped Physical / Social / Mental and explains 3-letter attribute rules", () => {
    render(<NeonShell />);
    const aliases = within(main()).getByRole("region", { name: "Aliases" });

    expect(ATTRIBUTE_ALIASES).toHaveLength(9);
    for (const entry of ATTRIBUTE_ALIASES) {
      expect(aliases).toHaveTextContent(entry.alias);
      expect(aliases).toHaveTextContent(entry.label);
    }

    // Explains attributes stay as 3-letter aliases unless Tabbed
    expect(aliases.textContent).toMatch(/first 3 letters/i);
    expect(aliases.textContent).toMatch(/stay as typed/i);
    expect(aliases.textContent).toMatch(/Tab/i);
  });

  it("lists all 27 SKILL_ALIASES (including 4-letter prefixes) grouped Physical / Social / Mental and explains skill auto-completion", () => {
    render(<NeonShell />);
    const aliases = within(main()).getByRole("region", { name: "Aliases" });

    expect(SKILL_ALIASES).toHaveLength(27);
    for (const entry of SKILL_ALIASES) {
      expect(aliases).toHaveTextContent(entry.alias);
      expect(aliases).toHaveTextContent(entry.label);
    }

    for (const fourLetter of ["inti", "perf", "pers", "stre"]) {
      const codeMatch = Array.from(aliases.querySelectorAll("code")).some((el) => el.textContent === fourLetter);
      expect(codeMatch).toBe(true);
    }

    // Grouped Physical, Social, Mental
    expect(within(aliases).getAllByText("Physical").length).toBeGreaterThanOrEqual(1);
    expect(within(aliases).getAllByText("Social").length).toBeGreaterThanOrEqual(1);
    expect(within(aliases).getAllByText("Mental").length).toBeGreaterThanOrEqual(1);

    // Explains auto-complete triggers (, ) or space)
    expect(aliases.textContent).toMatch(/auto-complete/i);
    expect(aliases.textContent).toMatch(/space/i);
  });

  it("clearly states that Disciplines are never auto-completed and must be typed out explicitly", () => {
    render(<NeonShell />);
    const aliases = within(main()).getByRole("region", { name: "Aliases" });
    expect(aliases.textContent).toMatch(/Disciplines/i);
    expect(aliases.textContent).toMatch(/never auto-completed/i);
    expect(aliases).toHaveTextContent("dominate");
    expect(aliases).toHaveTextContent("blood sorcery");
  });
});

describe("More page: Command Key reference card (v1.07)", () => {
  it("renders the Command Key card at the very bottom of More (after an intact Dark Pack card)", async () => {
    const page = await openMore();
    const darkPack = within(page).getByRole("region", { name: "Dark Pack" });
    const commandKey = within(page).getByRole("region", { name: "Command Key" });

    expect(darkPack.nextElementSibling).toBe(commandKey);
    expect(commandKey.nextElementSibling).toBeNull();
    expect(darkPack.querySelector(".notice")?.textContent).toBe(CREDITS.darkPack.text);
  });

  it("includes four distinct section headings: Dice Rolling, Rouse Rolls, Blood Surge Rolls, and Willpower Rolls", async () => {
    const page = await openMore();
    const commandKey = within(page).getByRole("region", { name: "Command Key" });

    expect(within(commandKey).getByRole("heading", { name: "Dice Rolling" })).toBeInTheDocument();
    expect(within(commandKey).getByRole("heading", { name: "Rouse Rolls" })).toBeInTheDocument();
    expect(within(commandKey).getByRole("heading", { name: "Blood Surge Rolls" })).toBeInTheDocument();
    expect(within(commandKey).getByRole("heading", { name: "Willpower Rolls" })).toBeInTheDocument();
  });

  it("documents Dice Rolling syntax, preview, outside + modifiers, and specialty", async () => {
    const page = await openMore();
    const section = within(within(page).getByRole("region", { name: "Command Key" })).getByRole("region", {
      name: "Dice Rolling",
    });

    for (const ex of [
      "(dex, stealth)",
      "(dex, stealth) diff 3",
      "(dex, stealth, -2) diff 1",
      "(6)",
      "(cha, dominate)",
      "(dex, stealth) bs + diff 2",
      "(dex, stealth) specialty + bs + diff 2",
    ]) {
      expect(section).toHaveTextContent(ex);
    }

    expect(section.textContent).toMatch(/parentheses/i);
    expect(section.textContent).toMatch(/commas/i);
    expect(section).toHaveTextContent("About to roll");
    expect(section).toHaveTextContent("specialty");
    expect(section.textContent).toMatch(/\+1 die/i);
  });

  it("documents Rouse Rolls syntax, Hunger outcomes, frenzy warning at Hunger 5, and (pool) rouse reminder", async () => {
    const page = await openMore();
    const section = within(within(page).getByRole("region", { name: "Command Key" })).getByRole("region", {
      name: "Rouse Rolls",
    });

    expect(section).toHaveTextContent("rouse");
    expect(section).toHaveTextContent("rouse 2");
    expect(section).toHaveTextContent("(dex, stealth) rouse");
    expect(section.textContent).toMatch(/1[–-]5/);
    expect(section.textContent).toMatch(/6[–-]10/);
    expect(section.textContent).toMatch(/Hunger 5/i);
    expect(section.textContent).toMatch(/frenzy/i);
    expect(section.textContent).toMatch(/reminder/i);
  });

  it("documents Blood Surge Rolls: standalone bs/bloodsurge vs inline (pool) bs, preview, and Blood Potency surge table", async () => {
    const page = await openMore();
    const section = within(within(page).getByRole("region", { name: "Command Key" })).getByRole("region", {
      name: "Blood Surge Rolls",
    });

    expect(section).toHaveTextContent("bs");
    expect(section).toHaveTextContent("bloodsurge");
    expect(section).toHaveTextContent("(dex, stealth) bs");
    expect(section).toHaveTextContent("(dex, stealth) specialty + bs + diff 2");
    expect(section).toHaveTextContent("About to roll");
    expect(section).toHaveTextContent("BP 0: +1");
    expect(section).toHaveTextContent("BP 1–2: +2");
    expect(section).toHaveTextContent("BP 3–4: +3");
    expect(section).toHaveTextContent("BP 5–6: +4");
    expect(section).toHaveTextContent("BP 7–8: +5");
    expect(section).toHaveTextContent("BP 9–10: +6");
  });

  it("documents Willpower Rolls: auto vs numbered picks, 1 superficial damage, normal dice only (never Hunger !), once per roll, Impaired refusal", async () => {
    const page = await openMore();
    const section = within(within(page).getByRole("region", { name: "Command Key" })).getByRole("region", {
      name: "Willpower Rolls",
    });

    expect(section).toHaveTextContent("willpower");
    expect(section).toHaveTextContent("wp");
    expect(section).toHaveTextContent("willpower 2 5");
    expect(section.textContent).toMatch(/1 superficial Willpower/i);
    expect(section.textContent).toMatch(/never.*Hunger dice/i);
    expect(section).toHaveTextContent("!");
    expect(section.textContent).toMatch(/once per roll/i);
    expect(section.textContent).toMatch(/Impaired/i);
  });

  it("deliberately omits housekeeping commands (undo, redo, reroll, clear) from Command Key", async () => {
    const page = await openMore();
    const commandKey = within(page).getByRole("region", { name: "Command Key" });
    const text = commandKey.textContent ?? "";

    expect(text).not.toMatch(/\bundo\b/i);
    expect(text).not.toMatch(/\bredo\b/i);
    expect(text).not.toMatch(/\breroll\b/i);
    expect(text).not.toMatch(/\bclear\b/i);
  });
});
