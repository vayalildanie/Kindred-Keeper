import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

// Marguerite is Toreador (Auspex, Celerity, Presence in clan): Presence 2 (Awe, Lingering Kiss at level 2), Auspex 1,
// Celerity 1, Obfuscate 1 (out of clan).
let key = "";
beforeEach(() => {
  localStorage.clear();
  // Before 1.05 the app started unlocked; these tests were written for that. Locked tests say so.
  localStorage.setItem("kk.locked", "0");
});

async function powers(text = MARGUERITE) {
  key = seedMarguerite(text);
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Powers" }));
  return screen.getByRole("main");
}
/** Locks editing from More, runs undo, and comes back to Powers (1.05: commands run only while locked). */
async function lockAndUndo() {
  const nav = within(screen.getByRole("navigation", { name: "Pages" }));
  await userEvent.click(nav.getByRole("button", { name: "More" }));
  await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
  await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "undo{Enter}");
  await userEvent.click(nav.getByRole("button", { name: "Powers" }));
  return screen.getByRole("main");
}

const card = (main: HTMLElement, name: string) => within(main).getByRole("region", { name });
const withClan = (clan: string) => MARGUERITE.replace("clan: Toreador", `clan: ${clan}`);
const dots = (name: string) => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.disciplines.find((d) => d.label === name)!.dots;
};

describe("Powers page: clan card", () => {
  it("a known clan lists its Disciplines, with no costs", async () => {
    const main = await powers();
    const clan = card(main, "Common Disciplines");
    expect(clan).toHaveTextContent("In clan: Auspex · Celerity · Presence");
    expect(clan).not.toHaveTextContent("Any other Discipline is allowed");
    expect(main).not.toHaveTextContent(/×|experience|teacher/);
  });

  it("Caitiff", async () => {
    const main = await powers(withClan("Caitiff"));
    expect(card(main, "Common Disciplines")).toHaveTextContent("Caitiff have no in-clan Disciplines. Any can be learned.");
    expect(main).not.toHaveTextContent("In clan");
    expect(main).not.toHaveTextContent("Out of clan");
  });

  it("thin-blood", async () => {
    const main = await powers(withClan("Thin-blood"));
    expect(card(main, "Common Disciplines")).toHaveTextContent(
      "Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller.",
    );
    expect(card(main, "Presence")).toHaveTextContent("Not one of the thin-bloods' Disciplines");
  });

  it("a clan the app doesn't know", async () => {
    const main = await powers(withClan("Moonborn"));
    expect(card(main, "Common Disciplines")).toHaveTextContent("Your clan isn't one the app knows, so it can't say which Disciplines are in clan.");
    expect(main).not.toHaveTextContent("Out of clan");
  });
});

describe("Powers page: a predator type's Disciplines (1.14 patch)", () => {
  const typed = (type: string, text = MARGUERITE) => `${text.replace(/^predator_type:.*\n/m, "")}\npredator_type: ${type}\n`;
  const lines = (main: HTMLElement) => [...card(main, "Common Disciplines").querySelectorAll(".clan-l")].map((p) => p.textContent);

  it.each([
    ["Sandman", "Sandman: Auspex or Obfuscate"],
    ["sandman", "Sandman: Auspex or Obfuscate"],
    ["Bagger", "Bagger: Blood Sorcery (Tremere or Banu Haqim only), Oblivion (Hecata only) or Obfuscate"],
  ])("%s adds its own line", async (type, line) => {
    expect(lines(await powers(typed(type)))).toEqual(["In clan: Auspex · Celerity · Presence", line]);
  });
  it.each(["Velvet Shadow", ""])("no line for %j", async (type) => {
    expect(lines(await powers(typed(type)))).toEqual(["In clan: Auspex · Celerity · Presence"]);
  });
  it("joins the Caitiff wording", async () => {
    expect(lines(await powers(typed("Sandman", withClan("Caitiff"))))).toEqual(["Caitiff have no in-clan Disciplines. Any can be learned.", "Sandman: Auspex or Obfuscate"]);
  });
});

describe("Powers page: Disciplines", () => {
  it("no In clan / Out of clan badges", async () => {
    const main = await powers();
    expect(card(main, "Presence")).not.toHaveTextContent("In clan");
    expect(card(main, "Obfuscate")).not.toHaveTextContent("Out of clan");
    for (const name of ["Presence", "Auspex", "Celerity", "Obfuscate"]) expect(card(main, name).querySelector(".tag")).toBeNull();
  });

  it("groups powers by level; a power without a level goes under Level not given", async () => {
    const main = await powers();
    const presence = card(main, "Presence");
    expect(presence).toHaveTextContent(/Level 2\s*Lingering Kiss/);
    expect(presence).toHaveTextContent(/Level not given\s*Awe/);
    expect(presence).not.toHaveTextContent("Level 1");
  });

  it("blood magic shows under its Discipline", async () => {
    const main = await powers(MARGUERITE.replace("  blood_sorcery:\n    dots: 0\n    rituals: []\n", "  blood_sorcery:\n    dots: 1\n    rituals: [Ward against Ghouls]\n"));
    expect(card(main, "Blood Sorcery")).toHaveTextContent(/Rituals\s*Ward against Ghouls/);
  });

  it("a ritual with a level shows it", async () => {
    const main = await powers(
      MARGUERITE.replace(
        "  blood_sorcery:\n    dots: 0\n    rituals: []\n",
        "  blood_sorcery:\n    dots: 1\n    rituals:\n      - name: Wake with Evening's Freshness\n        level: 1\n",
      ),
    );
    expect(card(main, "Blood Sorcery")).toHaveTextContent("Wake with Evening's Freshness · level 1");
  });

  it("Blood Potency effects and file notes stay", async () => {
    const main = await powers();
    expect(card(main, "Blood Potency")).toHaveTextContent("Blood surge +2 dice");
    expect(card(main, "Notes on your file")).toHaveTextContent("Obfuscate is out of clan");
  });
});

describe("Powers page: unlocked and locked", () => {
  it("unlocked: an out-of-clan card reminds softly; in-clan cards don't", async () => {
    const main = await powers();
    expect(within(card(main, "Obfuscate")).getByText("Not one of Toreador's Disciplines")).toBeInTheDocument();
    expect(card(main, "Presence")).not.toHaveTextContent("Not one of");
    expect(main).toHaveTextContent("Tap the dots to change a Discipline: each new dot asks for its power. Tap a power to see its card.");
  });

  it("unlocked, thin-blood: Alchemy gets no reminder", async () => {
    const main = await powers(withClan("Thin-blood").replace("  thin_blood_alchemy:\n    dots: 0\n", "  thin_blood_alchemy:\n    dots: 1\n"));
    expect(card(main, "Thin-blood Alchemy")).not.toHaveTextContent("Not one of");
  });

  it("unlocked: tapping the dots changes them; once locked, undo takes the editing back", async () => {
    const main = await powers();
    await userEvent.click(within(card(main, "Presence")).getByRole("button", { name: "Set Presence to 3" }));
    expect(dots("Presence")).toBe(3);
    await lockAndUndo();
    expect(dots("Presence")).toBe(2);
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("Undid editing");
  });

  it("locked: no reminder, only the 8 fold buttons, the powers' cards and the names, the roll hint", async () => {
    setLocked(true);
    const main = await powers();
    expect(main).not.toHaveTextContent("Not one of");
    // 1.05 part B: besides the 8 folds, the only buttons open the cards of powers in the list, and (1.14) add a Discipline to the roll.
    const buttons = within(main).queryAllByRole("button");
    expect(buttons.filter((b) => b.classList.contains("drow-b"))).toHaveLength(8);
    expect(buttons.filter((b) => !b.classList.contains("drow-b")).every((b) => b.classList.contains("pname") || b.classList.contains("dadd"))).toBe(true);
    expect(within(main).queryAllByRole("button", { name: /^Set / })).toEqual([]);
    expect(main).toHaveTextContent("Tap a Discipline's name to add its dots to the roll.");
  });
});
describe("Powers page: Blood Potency", () => {
  it("unlocked: Raise and Lower on its card; Raise makes it 2", async () => {
    const main = await powers();
    const bp = card(main, "Blood Potency");
    expect(within(bp).getByRole("button", { name: "Lower Blood Potency" })).toBeInTheDocument();
    await userEvent.click(within(bp).getByRole("button", { name: "Raise Blood Potency" }));
    expect(card(screen.getByRole("main"), "Blood Potency").querySelector(".huge")).toHaveTextContent(/^2$/);
  });

  it("locked: no buttons", async () => {
    setLocked(true);
    const main = await powers();
    const bp = card(main, "Blood Potency");
    expect(within(bp).queryByRole("button", { name: "Raise Blood Potency" })).toBeNull();
    expect(within(bp).queryByRole("button", { name: "Lower Blood Potency" })).toBeNull();
  });
});

describe("Powers page: every Discipline (locked view)", () => {
  // The dimmed rows, by name, top to bottom.
  const rows = (main: HTMLElement) => [...main.querySelectorAll(".drow .dname")].map((e) => e.textContent);

  it("lit cards: every Discipline above 0 dots, in file order, with a lit symbol", async () => {
    const main = await powers();
    expect([...main.querySelectorAll(".card.lit .h")].map((h) => h.textContent)).toEqual(["Presence", "Auspex", "Celerity", "Obfuscate"]);
    expect(card(main, "Presence").querySelector('.dsg[data-disc="presence"]')).toHaveAttribute("data-lit", "true");
    expect(within(main).queryByRole("region", { name: "Animalism" })).toBeNull();
  });

  it("dimmed rows: Not learned yet · 8, A to Z for a Toreador with all three in clan lit", async () => {
    const main = await powers();
    expect(main).toHaveTextContent("Not learned yet · 8");
    expect(rows(main)).toEqual(["Animalism", "Blood Sorcery", "Dominate", "Fortitude", "Oblivion", "Potence", "Protean", "Thin-blood Alchemy"]);
    expect(main.querySelector('.drow .dsg[data-disc="animalism"]')).toHaveAttribute("data-lit", "false");
  });

  it("the clan's own dimmed Disciplines come first (Tremere)", async () => {
    const main = await powers(withClan("Tremere"));
    expect(rows(main).slice(0, 3)).toEqual(["Blood Sorcery", "Dominate", "Animalism"]);
  });

  it("thin-blood: Thin-blood Alchemy first; a clan the app doesn't know: plain A to Z", async () => {
    expect(rows(await powers(withClan("Thin-blood")))[0]).toBe("Thin-blood Alchemy");
    cleanup();
    expect(rows(await powers(withClan("Moonborn")))[0]).toBe("Animalism");
  });

  it("a row unfolds and folds", async () => {
    const main = await powers();
    const row = within(main).getByRole("button", { name: /^Animalism/ });
    expect(row).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(main).toHaveTextContent("0 dots, not learned yet.");
    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(main).not.toHaveTextContent("0 dots, not learned yet.");
  });

  it("an unfolded row shows what is still written under it", async () => {
    const main = await powers(MARGUERITE.replace("    rituals: []\n", "    rituals: [Ward against Ghouls]\n"));
    await userEvent.click(within(main).getByRole("button", { name: /^Blood Sorcery/ }));
    expect(main).toHaveTextContent("Ward against Ghouls");
  });

  it("dots without a named power show top right", async () => {
    const main = await powers(MARGUERITE.replace("  auspex:\n    dots: 1\n", "  auspex:\n    dots: 2\n"));
    expect(card(main, "Auspex")).toHaveTextContent("2 dots unnamed");
    expect(card(main, "Celerity")).toHaveTextContent("1 dot unnamed");
    expect(card(main, "Presence")).not.toHaveTextContent("unnamed");
    expect(main).not.toHaveTextContent("without a power named");
  });

  it("a Storyteller-made Discipline: lit above 0 with the plain diamond", async () => {
    const main = await powers(MARGUERITE.replace("  thin_blood_alchemy:", "  Bloodlust:\n    dots: 1\n  thin_blood_alchemy:"));
    expect(card(main, "Bloodlust").querySelector(".dsg")).toHaveClass("plain");
  });

  it("every Discipline at 0: a 'No Discipline has dots yet.' card and 12 rows", async () => {
    const zero = MARGUERITE.replace(/(\n {2}(presence|auspex|celerity|obfuscate):\n {4}dots: )\d/g, "$10");
    const main = await powers(zero);
    expect(main).toHaveTextContent("No Discipline has dots yet.");
    expect(main).toHaveTextContent("Not learned yet · 12");
  });

  it("locked: the Locked chip; unlocked: none", async () => {
    setLocked(true);
    expect(await powers()).toHaveTextContent(/Locked/);
    cleanup();
    setLocked(false);
    expect(await powers()).not.toHaveTextContent(/Locked/);
  });
});

describe("Powers page: a first dot from a dimmed row (unlocked)", () => {
  it("an unfolded row has dots; a first dot lights the Discipline; undo puts it back", async () => {
    const main = await powers();
    await userEvent.click(within(main).getByRole("button", { name: /^Animalism/ }));
    await userEvent.click(within(main).getByRole("button", { name: "Set Animalism to 1" }));
    expect(dots("Animalism")).toBe(1);
    expect(card(main, "Animalism")).toBeInTheDocument();
    const back = await lockAndUndo();
    expect(dots("Animalism")).toBe(0);
    expect(within(back).getByRole("button", { name: /^Animalism/ })).toBeInTheDocument();
  });

  it("locked: an unfolded row has no dots to tap", async () => {
    setLocked(true);
    const main = await powers();
    await userEvent.click(within(main).getByRole("button", { name: /^Animalism/ }));
    expect(within(main).queryByRole("button", { name: /^Set Animalism/ })).toBeNull();
  });

  it("1.06: Powers page does not show the 'From your file' badge", async () => {
    const main = await powers();
    expect(within(main).queryByText("From your file")).toBeNull();
    expect(main.querySelectorAll(".file")).toHaveLength(0);
  });
});

describe("Powers page: a Discipline's name joins the roll (1.14)", () => {
  const line = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
  const name = (main: HTMLElement, label: string) => within(card(main, label)).queryByRole("button", { name: label });

  it("locked: a tap adds it, and Powers stays the page", async () => {
    setLocked(true);
    const main = await powers();
    expect(name(main, "Presence")).toHaveAttribute("title", "Add to the roll");
    await userEvent.click(name(main, "Presence")!);
    expect(line()).toHaveValue("(presence)");
    // Presence 2, and no more.
    expect(screen.getByTestId("dice-preview").querySelectorAll("[data-testid^=die-]")).toHaveLength(2);
    await userEvent.click(name(main, "Auspex")!);
    expect(line()).toHaveValue("(presence, auspex)");
    expect(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Powers" })).toHaveAttribute("aria-current", "page");
  });

  it("joins what is typed already", async () => {
    setLocked(true);
    const main = await powers();
    await userEvent.type(line(), "(charisma)");
    await userEvent.click(name(main, "Presence")!);
    expect(line()).toHaveValue("(charisma, presence)");
  });

  it("a name the roll line can't read, and every name while unlocked, is plain text", async () => {
    setLocked(true);
    const main = await powers(MARGUERITE.replace("  thin_blood_alchemy:", "  Awareness:\n    dots: 1\n  thin_blood_alchemy:"));
    expect(card(main, "Awareness")).toBeInTheDocument();
    expect(name(main, "Awareness")).toBeNull();
    cleanup();
    setLocked(false);
    expect(name(await powers(), "Presence")).toBeNull();
  });

  it.each([
    [["Far Reach", "Haze", "Envelop"], null],
    [["Far Reach"], "2 dots unnamed"],
  ])("Thin-blood Alchemy 3 counts its formulae: %j", async (formulae, says) => {
    const from = MARGUERITE.indexOf("  thin_blood_alchemy:");
    const block = MARGUERITE.slice(from).replace(/dots: 0/, "dots: 3").replace(/formulae: \[\]/, `formulae: [${formulae.join(", ")}]`);
    const alchemy = card(await powers(MARGUERITE.slice(0, from) + block), "Thin-blood Alchemy");
    expect(alchemy).toHaveTextContent("Far Reach");
    if (says) expect(alchemy).toHaveTextContent(says);
    else expect(alchemy).not.toHaveTextContent("unnamed");
  });
});
