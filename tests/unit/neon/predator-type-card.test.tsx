import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { PREDATOR_TYPES } from "@/lib/predators/list";
import { readSheet } from "@/lib/sheet/read";
import { withoutReceipts } from "@/lib/sheet/receipts";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";
import { as104 } from "../sheet/open";

const MARGUERITE = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

beforeEach(() => {
  localStorage.clear();
  setLocked(true);
});

async function openStory() {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
  return screen.getByRole("main");
}

describe("Story Predator Type card (1.09)", () => {
  it("places Notes first and Predator Type between Convictions and Advantages, keeping Sire free of Predator", async () => {
    seedMarguerite();
    const main = await openStory();
    const headings = within(main)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
    expect(headings.indexOf("Notes")).toBe(0);
    const ci = headings.indexOf("Convictions & Touchstones");
    const pi = headings.indexOf("Predator Type");
    const ai = headings.indexOf("Advantages");
    const fi = headings.indexOf("Flaws");
    expect(ci).toBeGreaterThan(-1);
    expect(pi).toBe(ci + 1);
    expect(ai).toBe(pi + 1);
    expect(fi).toBe(ai + 1);

    const sire = within(main).getByRole("region", { name: "Sire" });
    // 1.14: generation has its own card on Powers; the header still shows it.
    expect(sire).not.toHaveTextContent("Generation");
    expect(screen.getByRole("banner")).toHaveTextContent("Gen 12");
    expect(sire).not.toHaveTextContent("Predator:");
  });

  it("shows description and Hunting rolls for Sandman, Alleycat, Trapdoor, and notes for Blood Leech and Tithe Collector", async () => {
    for (const [name, expected] of [
      ["Sandman", ["Dexterity + Stealth", "sleep"]],
      ["Alleycat", ["Strength + Brawl", "Wits + Streetwise"]],
      ["Trapdoor", ["Haven"]],
      ["Blood Leech", ["Play out the encounter"]],
      ["Tithe Collector", ["no hunting pool"]],
    ] as const) {
      localStorage.clear();
      setLocked(true);
      seedMarguerite(MARGUERITE.replace("predator_type: Siren", `predator_type: ${name}`));
      const { unmount } = render(<NeonShell />);
      await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
      const card = within(screen.getByRole("main")).getByRole("region", { name: "Predator Type" });
      for (const piece of expected) expect(card).toHaveTextContent(piece);
      unmount();
    }
  });

  it("the description follows the name in one line, with Hunting under it and the reference apart (1.14)", async () => {
    seedMarguerite();
    const card = within(await openStory()).getByRole("region", { name: "Predator Type" });
    const line = within(card).getByRole("button", { name: "Siren" }).closest("p")!;
    expect(line.textContent).toMatch(/^Siren: Uses the promise of intimacy as cover for feeding\./);
    expect(line).not.toContainElement(within(card).getByRole("region", { name: "Creation reference — not applied" }));
    expect(line.compareDocumentPosition(within(card).getByText("Hunting:")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(card).getAllByText(/Uses the promise of intimacy/)).toHaveLength(1);
  });

  it("groups the reference by specialty, Discipline, advantages, flaws, Humanity and other, hiding empty groups", async () => {
    const all = ["Specialty (choose one)", "Discipline (one dot, choose one)", "Advantages", "Flaws", "Humanity", "Other", "Notes"];
    for (const [name, expected] of [
      [
        "Blood Leech",
        {
          "Specialty (choose one)": ["Brawl (Kindred) · Stealth (Against Kindred)"],
          "Discipline (one dot, choose one)": ["Celerity · Protean"],
          Flaws: ["Choose one: Dark Secret (Diablerist, 2 dots) or Shunned (2 dots)", "Prey Exclusion (Mortals, 2 dots)"],
          Humanity: ["Lose 1"],
          Other: ["Gain 1 Blood Potency"],
        },
      ],
      [
        "Consensualist",
        {
          "Specialty (choose one)": ["Medicine (Phlebotomy) · Persuasion (Vessels)"],
          "Discipline (one dot, choose one)": ["Auspex · Fortitude"],
          Flaws: ["Dark Secret (Masquerade Breacher, 1 dot)", "Prey Exclusion (Non-consenting, 1 dot)"],
          Humanity: ["Gain 1"],
          Notes: ["Rare among ancillae and older Kindred"],
        },
      ],
      [
        "Sandman",
        {
          "Specialty (choose one)": ["Medicine (Anesthetics) · Stealth (Break-in)"],
          "Discipline (one dot, choose one)": ["Auspex · Obfuscate"],
          Advantages: ["Resources (1 dot)"],
        },
      ],
    ] as [string, Record<string, string[]>][]) {
      localStorage.clear();
      setLocked(true);
      seedMarguerite(MARGUERITE.replace("predator_type: Siren", `predator_type: ${name}`));
      const { unmount } = render(<NeonShell />);
      await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
      const details = within(screen.getByRole("main")).getByRole("region", { name: "Creation reference — not applied" });
      for (const group of all) {
        const list = within(details).queryByRole("list", { name: group });
        const items = list ? within(list).getAllByRole("listitem").map((li) => li.textContent) : null;
        expect(items, `${name}: ${group}`).toEqual(expected[group] ?? null);
      }
      unmount();
    }
  });

  it("shows imported unknown predator type alone without description or disclosure, and never offers it in the picker", async () => {
    const key = seedMarguerite(MARGUERITE.replace("predator_type: Siren", "predator_type: Velvet Shadow"));
    const main = await openStory();
    const card = within(main).getByRole("region", { name: "Predator Type" });
    expect(card).toHaveTextContent("Velvet Shadow");
    expect(within(card).queryByRole("button")).toBeNull();
    expect(card).not.toHaveTextContent("Creation reference");

    // Unlock and inspect picker
    const nav = screen.getByRole("navigation", { name: "Pages" });
    await userEvent.click(within(nav).getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await userEvent.click(within(nav).getByRole("button", { name: "Story" }));

    const unlockedCard = within(screen.getByRole("main")).getByRole("region", { name: "Predator Type" });
    expect(unlockedCard).toHaveTextContent("Velvet Shadow");
    const select = within(unlockedCard).getByRole("combobox", { name: "Predator Type" }) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);
    expect(options).not.toContain("Velvet Shadow");
    expect(options.filter(Boolean)).toEqual(PREDATOR_TYPES.map((p) => p.name));
    expect(select.options[0].disabled).toBe(true);
    expect(select.options[0].textContent).toBe("Choose a predator type");

    await userEvent.click(within(unlockedCard).getByRole("button", { name: "Clear predator type" }));
    const saved = loadText(key)!;
    expect(withoutReceipts(saved)).not.toContain("Velvet Shadow");
    const r = readSheet(saved);
    expect(r.ok && r.sheet.predatorType).toBeNull();
  });

  it("shows empty message when blank and Thin-blood message with no picker when Thin-blood", async () => {
    seedMarguerite(as104("name: Blank\nclan: Brujah\n"));
    let { unmount } = render(<NeonShell />);
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
    expect(within(screen.getByRole("main")).getByRole("region", { name: "Predator Type" })).toHaveTextContent("No predator type set.");
    unmount();

    localStorage.clear();
    setLocked(false);
    seedMarguerite(as104("name: Thin\nclan: Thin-blood\n"));
    ({ unmount } = render(<NeonShell />));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Story" }));
    const card = within(screen.getByRole("main")).getByRole("region", { name: "Predator Type" });
    expect(card).toHaveTextContent("Thin-bloods have no predator type.");
    expect(within(card).queryByRole("combobox")).toBeNull();
    unmount();
  });
});
