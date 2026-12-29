import { describe, expect, it } from "vitest";
import { blankSheetText, disciplinesSection } from "@/lib/sheet/blank";
import { readSheet } from "@/lib/sheet/read";

/** A character of `clan`: `lines` go under the clan, `dots` in its Disciplines. */
function open(clan: string, lines: string, dots: Record<string, number> = {}) {
  const section = disciplinesSection(Object.fromEntries(Object.entries(dots).map(([k, n]) => [k, `dots: ${n}`])));
  const r = readSheet(`sheet: 1.05\nname: Ana\nclan: ${clan}\n${lines}${section}`);
  if (!r.ok) throw new Error(r.error.message);
  return { sheet: r.sheet, codes: r.warnings.map((w) => w.code), notes: r.warnings };
}
const SEDUCTION = "skills:\n  persuasion: 1\nspecialties:\n  persuasion: [Seduction]\n";

describe("out-of-clan notes and the predator type (2.0)", () => {
  it("a Discipline the type offers gets no note, but is still out of clan", () => {
    const { sheet, codes } = open("Tremere", `predator_type: Siren\n${SEDUCTION}`, { presence: 1, fortitude: 3 });
    expect(codes).toEqual([]);
    const out = Object.fromEntries(sheet.disciplines.map((d) => [d.key, d.outOfClan]));
    expect([out.presence, out.fortitude, out.auspex]).toEqual([true, true, false]);
  });
  it("another one still does", () => {
    const { notes } = open("Tremere", `predator_type: Siren\n${SEDUCTION}`, { presence: 1, potence: 1 });
    expect(notes.map((w) => w.message)).toEqual(["Potence is out of clan for Tremere"]);
  });
  it("a limit counts: Oblivion from a Bagger is for a Hecata only", () => {
    const bagger = "predator_type: Bagger\nskills:\n  larceny: 1\nspecialties:\n  larceny: [Lock Picking]\n";
    expect(open("Brujah", bagger, { oblivion: 1 }).codes).toEqual(["out-of-clan"]);
    expect(open("Brujah", bagger, { obfuscate: 1 }).codes).toEqual([]);
  });
  it("without a type the note stays", () => expect(open("Tremere", "", { presence: 1 }).codes).toEqual(["out-of-clan"]));
});

describe("the specialty note (2.0)", () => {
  it("is on the predator_type line", () => {
    expect(open("Tremere", "predator_type: Siren\n").notes).toEqual([
      {
        code: "predator-specialty",
        path: ["predator_type"],
        line: 4,
        message: "Siren gives a specialty: Persuasion (Seduction) or Subterfuge (Seduction); neither is on this sheet",
      },
    ]);
  });
  it("reads the type whatever its capitals and spaces", () => expect(open("Tremere", 'predator_type: " siren "\n').codes).toEqual(["predator-specialty"]));
  it.each([
    ["no type", "Tremere", ""],
    ["a type the app doesn't know", "Tremere", "predator_type: Velvet Shadow\n"],
    ["the specialty is there", "Tremere", `predator_type: Siren\n${SEDUCTION}`],
  ])("no note: %s", (_, clan, lines) => expect(open(clan, lines).codes).toEqual([]));
  it("a Thin-blood's type is ignored, so it gives nothing", () => expect(open("Thin-blood", "predator_type: Siren\n").codes).toEqual(["predator-thin-blood"]));
  it("the blank character has no notes", () => {
    const r = readSheet(blankSheetText());
    expect(r.ok && r.warnings).toEqual([]);
  });
});
