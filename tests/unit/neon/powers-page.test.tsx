import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { readSheet } from "@/lib/sheet/read";
import { loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";

// Marguerite is Toreador (Auspex, Celerity, Presence in clan): Presence 2 (Awe, Lingering Kiss at level 2), Auspex 1,
// Celerity 1, Obfuscate 1 (out of clan).
let key = "";
beforeEach(() => localStorage.clear());

async function powers(text = MARGUERITE) {
  key = seedMarguerite(text);
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "Powers" }));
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
    const clan = card(main, "Clan Disciplines");
    expect(clan).toHaveTextContent("In clan: Auspex · Celerity · Presence. Any other Discipline is allowed.");
    expect(main).not.toHaveTextContent(/×|experience|teacher/);
  });

  it("Caitiff", async () => {
    const main = await powers(withClan("Caitiff"));
    expect(card(main, "Clan Disciplines")).toHaveTextContent("Caitiff have no in-clan Disciplines. Any can be learned.");
    expect(main).not.toHaveTextContent("In clan");
    expect(main).not.toHaveTextContent("Out of clan");
  });

  it("thin-blood", async () => {
    const main = await powers(withClan("Thin-blood"));
    expect(card(main, "Clan Disciplines")).toHaveTextContent(
      "Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller.",
    );
    expect(card(main, "Presence")).toHaveTextContent("Not one of the thin-bloods' Disciplines");
  });

  it("a clan the app doesn't know", async () => {
    const main = await powers(withClan("Moonborn"));
    expect(card(main, "Clan Disciplines")).toHaveTextContent("Your clan isn't one the app knows, so it can't say which Disciplines are in clan.");
    expect(main).not.toHaveTextContent("Out of clan");
  });
});

describe("Powers page: Disciplines", () => {
  it("no In clan / Out of clan badges", async () => {
    const main = await powers();
    expect(card(main, "Presence")).not.toHaveTextContent("In clan");
    expect(card(main, "Obfuscate")).not.toHaveTextContent("Out of clan");
    for (const name of ["Presence", "Auspex", "Celerity", "Obfuscate"]) expect(card(main, name).querySelector(".tag")).toBeNull();
  });

  it("a Discipline at 0 dots has no card yet", async () => {
    const main = await powers(MARGUERITE.replace("  auspex:\n    dots: 1\n", "  auspex:\n    dots: 0\n"));
    expect(within(main).queryByRole("region", { name: "Auspex" })).toBeNull();
  });

  it("groups powers by level; a power without a level goes under Level not given", async () => {
    const main = await powers();
    const presence = card(main, "Presence");
    expect(presence).toHaveTextContent(/Level 2\s*Lingering Kiss/);
    expect(presence).toHaveTextContent(/Level not given\s*Awe/);
    expect(presence).not.toHaveTextContent("Level 1");
  });

  it("dots without a named power are counted", async () => {
    const main = await powers();
    expect(card(main, "Auspex")).toHaveTextContent("1 dot without a power named");
    expect(card(main, "Presence")).not.toHaveTextContent("without a power named");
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
    expect(main).toHaveTextContent("Tap the dots to change a Discipline. Powers and rituals: Export, edit in a text editor, Import.");
  });

  it("unlocked, thin-blood: Alchemy gets no reminder", async () => {
    const main = await powers(withClan("Thin-blood").replace("  thin_blood_alchemy:\n    dots: 0\n", "  thin_blood_alchemy:\n    dots: 1\n"));
    expect(card(main, "Thin-blood Alchemy")).not.toHaveTextContent("Not one of");
  });

  it("unlocked: tapping the dots changes them, and undo takes it back", async () => {
    const main = await powers();
    await userEvent.click(within(card(main, "Presence")).getByRole("button", { name: "Set Presence to 3" }));
    expect(dots("Presence")).toBe(3);
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "undo{Enter}");
    expect(dots("Presence")).toBe(2);
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("Undid tap: Presence 3");
  });

  it("locked: no reminder, no buttons, the export hint", async () => {
    setLocked(true);
    const main = await powers();
    expect(main).not.toHaveTextContent("Not one of");
    expect(within(main).queryAllByRole("button")).toEqual([]);
    expect(main).toHaveTextContent("To change these: Export, edit in a text editor, Import.");
  });
});
