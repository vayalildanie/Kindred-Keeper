import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { blankSheetText } from "@/lib/sheet/blank";
import { readLists, rebuildDisciplines, type Entry } from "@/lib/sheet/disciplines-section";
import { readSheet } from "@/lib/sheet/read";
import { loadText } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

let key = "";

/** A Ventrue (Dominate in clan) with these Disciplines, opened on Powers. */
async function powers(edits: Record<string, { dots?: number; powers?: Entry[]; rituals?: Entry[] }> = {}, clan = "Ventrue", text?: string) {
  let t = text ?? blankSheetText("Ana", clan);
  if (Object.keys(edits).length) {
    t = rebuildDisciplines(
      t,
      Object.fromEntries(Object.entries(edits).map(([k, e]) => [k, { dots: e.dots, lists: { ...(e.powers ? { powers: e.powers } : {}), ...(e.rituals ? { rituals: e.rituals } : {}) } }])),
    );
  }
  key = seedMarguerite(t);
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Powers" }));
  return screen.getByRole("main");
}

const card = (name: string) => within(screen.getByRole("main")).getByRole("region", { name });
const listOf = (path: string) => readLists(loadText(key)!)[path].map((e) => e.name);
const sheet = () => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
};
const dialog = (name: string | RegExp) => screen.getByRole("dialog", { name });

async function spend() {
  const nav = within(screen.getByRole("navigation", { name: "Pages" }));
  await userEvent.click(nav.getByRole("button", { name: "Advance" }));
  await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /Spend experience/ }));
  await userEvent.click(nav.getByRole("button", { name: "Powers" }));
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("kk.locked", "0");
});

describe("a dot asks for its power (1.05 part B)", () => {
  it("unlocked: a Dominate dot opens the choices; picking Mesmerize writes it", async () => {
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Set Dominate to 2" }));
    const d = dialog("Choose a Dominate power (level 2 or below)");
    expect(within(d).queryByRole("button", { name: /^Cloud Memory/ })).toBeNull();
    await userEvent.click(within(d).getByRole("button", { name: /^Mesmerize · 2/ }));
    expect(listOf("dominate.powers")).toEqual(["Cloud Memory", "Mesmerize"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closing keeps the dot and shows 1 power to choose, which reopens the list", async () => {
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Set Dominate to 2" }));
    await userEvent.click(within(dialog(/Choose a Dominate power/)).getByRole("button", { name: "Close" }));
    expect(sheet().disciplines.find((x) => x.key === "dominate")!.dots).toBe(2);
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "1 power to choose" }));
    expect(dialog("Choose a Dominate power (level 2 or below)")).toBeInTheDocument();
  });

  it("spending: Dementation is disabled and says what it needs; unlocked it can be picked", async () => {
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Set Dominate to 2" }));
    const free = within(dialog(/Choose a Dominate power/)).getByRole("button", { name: /^Dementation · 2 · needs Obfuscate 2/ });
    expect(free).toBeEnabled();
    await userEvent.click(free);
    expect(listOf("dominate.powers")).toContain("Dementation");
    expect(card("Dominate")).toHaveTextContent("needs Obfuscate 2");
  });

  it("spending: an unmet amalgam can't be picked", async () => {
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    await spend();
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Set Dominate to 2" }));
    expect(within(dialog(/Choose a Dominate power/)).getByRole("button", { name: /^Dementation · 2 · needs Obfuscate 2/ })).toBeDisabled();
  });

  it("a Blood Sorcery dot asks for a power, then a free ritual", async () => {
    await powers({}, "Tremere");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /^Blood Sorcery/ }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Set Blood Sorcery to 1" }));
    await userEvent.click(within(dialog("Choose a Blood Sorcery power (level 1 or below)")).getByRole("button", { name: /^Corrosive Vitae/ }));
    await userEvent.click(within(dialog("Choose a free ritual (level 1 or below)")).getByRole("button", { name: /^Wake with Evening's Freshness/ }));
    expect(listOf("blood_sorcery.powers")).toEqual(["Corrosive Vitae"]);
    expect(listOf("blood_sorcery.rituals")).toEqual(["Wake with Evening's Freshness"]);
  });

  it("Thin-blood Alchemy asks for a formula only", async () => {
    await powers({}, "Thin-blood");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /^Thin-blood Alchemy/ }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Set Thin-blood Alchemy to 1" }));
    expect(dialog("Choose a free formula (level 1 or below)")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: /power/ })).toBeNull();
  });

  it("Add ritual adds an extra ritual", async () => {
    await powers({ blood_sorcery: { dots: 1, powers: [{ name: "Corrosive Vitae", level: 1 }], rituals: [{ name: "Wake with Evening's Freshness", level: 1 }] } }, "Tremere");
    await userEvent.click(within(card("Blood Sorcery")).getByRole("button", { name: "Add ritual" }));
    await userEvent.click(within(dialog(/Choose a ritual/)).getByRole("button", { name: /^Blood Walk/ }));
    expect(listOf("blood_sorcery.rituals")).toContain("Blood Walk");
  });
});

describe("lowering a dot (1.05 part B)", () => {
  it("takes this session's pick with it", async () => {
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Set Dominate to 2" }));
    await userEvent.click(within(dialog(/Choose a Dominate power/)).getByRole("button", { name: /^Mesmerize · 2/ }));
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Dominate 2, tap to lower" }));
    expect(listOf("dominate.powers")).toEqual(["Cloud Memory"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("with no session pick asks which power to drop; Keep them all keeps them", async () => {
    await powers({ dominate: { dots: 2, powers: [{ name: "Cloud Memory", level: 1 }, { name: "Mesmerize", level: 2 }] } });
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Dominate 2, tap to lower" }));
    const d = dialog("Choose a Dominate power to drop");
    await userEvent.click(within(d).getByRole("button", { name: "Keep them all" }));
    expect(listOf("dominate.powers")).toEqual(["Cloud Memory", "Mesmerize"]);
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: "Dominate 1, tap to lower" }));
    await userEvent.click(within(dialog("Choose a Dominate power to drop")).getByRole("button", { name: /^Drop Mesmerize/ }));
    expect(listOf("dominate.powers")).toEqual(["Cloud Memory"]);
  });
});

describe("what the sheet shows (1.05 part B)", () => {
  it("locked: only the sheet's powers; a card shows effect and the credit", async () => {
    localStorage.setItem("kk.locked", "1");
    await powers({ dominate: { dots: 1, powers: [{ name: "Cloud Memory", level: 1 }] } });
    expect(within(card("Dominate")).queryByRole("button", { name: /to choose|Add/ })).toBeNull();
    await userEvent.click(within(card("Dominate")).getByRole("button", { name: /^Cloud Memory/ }));
    const c = within(card("Dominate")).getByRole("region", { name: "Cloud Memory" });
    expect(c).toHaveTextContent("Paradox VTM wiki");
    expect(c).toHaveTextContent("Corebook");
  });

  it("a name not in the list reads not in the list; - Awe expands on the first pick", async () => {
    await powers({}, "Toreador", MARGUERITE.replace("      - Awe", "      - Awe\n      - Starlight Song"));
    expect(card("Presence")).toHaveTextContent("Starlight Song · not in the list");
    await userEvent.click(within(card("Presence")).getByRole("button", { name: "Set Presence to 3" }));
    await userEvent.click(within(dialog(/Choose a Presence power/)).getByRole("button", { name: /^Dread Gaze/ }));
    expect(readLists(loadText(key)!)["presence.powers"]).toContainEqual({ name: "Awe", level: 1 });
    expect(sheet().disciplines.find((x) => x.key === "presence")!.powers.map((p) => p.name)).toContain("Dread Gaze");
  });

  it("More shows the power list credit", async () => {
    await powers();
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "More" }));
    expect(screen.getByRole("main")).toHaveTextContent("Power descriptions adapted from the Paradox VTM wiki (vtm.paradoxwikis.com), CC BY-SA 3.0.");
  });
});
