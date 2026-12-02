import { describe, expect, test } from "vitest";
import { disciplinesSection } from "@/lib/sheet/blank";
import { DISCIPLINES } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { readSheet } from "@/lib/sheet/read";
import { open, sheetText } from "./open";

const of = (sheet: Sheet, key: string) => sheet.disciplines.find((d) => d.key === key)!;

describe("readSheet: disciplines", () => {
  test("long form with powers; all 12 read", () => {
    const { sheet, warnings } = open(
      disciplinesSection({ potence: "dots: 1", celerity: "dots: 2\npowers:\n  - Cat's Grace\n  - name: Fleetness\n    level: 2\n    pool: Dexterity + Celerity" }),
      "Brujah",
    );
    expect(sheet.disciplines).toHaveLength(12);
    expect([of(sheet, "potence").dots, of(sheet, "celerity").dots]).toEqual([1, 2]);
    expect(of(sheet, "celerity").powers).toEqual([
      { name: "Cat's Grace", level: null, pool: null, rouse: null, requires: null, note: null },
      { name: "Fleetness", level: 2, pool: "Dexterity + Celerity", rouse: null, requires: null, note: null },
    ]);
    expect(warnings).toEqual([]);
  });
  test("file order kept", () => {
    const reversed = `disciplines:\n${[...DISCIPLINES].reverse().map((k) => `  ${k}:\n    dots: 0\n`).join("")}`;
    expect(open(reversed).sheet.disciplines.map((d) => d.key)).toEqual([...DISCIPLINES].reverse());
  });
  test("multi-word labels", () => {
    const t = disciplinesSection().replace("  blood_sorcery:", "  Blood Sorcery:");
    const { sheet } = open(t, "Caitiff");
    expect([of(sheet, "blood_sorcery").label, of(sheet, "thin_blood_alchemy").label]).toEqual(["Blood Sorcery", "Thin-blood Alchemy"]);
  });
  test("out of clan is flagged, never refused", () => {
    const { sheet, warnings } = open(disciplinesSection({ dominate: "dots: 1" }));
    expect(of(sheet, "dominate")).toMatchObject({ dots: 1, outOfClan: true });
    expect(warnings.map((w) => [w.code, w.line])).toEqual([["out-of-clan", 14]]);
  });
  test("caitiff never flagged; thin-blood flags all but alchemy", () => {
    expect(of(open(disciplinesSection({ dominate: "dots: 1" }), "Caitiff").sheet, "dominate").outOfClan).toBe(false);
    const t = open(disciplinesSection({ thin_blood_alchemy: "dots: 1\nmethod: Athanor Corporis\nformulae: [Far Reach]", auspex: "dots: 1" }), "Thin-blood");
    expect([of(t.sheet, "thin_blood_alchemy").outOfClan, of(t.sheet, "auspex").outOfClan]).toEqual([false, true]);
    expect(of(t.sheet, "thin_blood_alchemy")).toMatchObject({ method: "Athanor Corporis", formulae: [{ name: "Far Reach", level: null, note: null }] });
  });
  test("unknown discipline kept as written, no warning, no flag", () => {
    const { sheet, warnings } = open(disciplinesSection({ Vicissitude: "dots: 2" }));
    expect(of(sheet, "vicissitude")).toMatchObject({ label: "Vicissitude", dots: 2, outOfClan: false });
    expect(warnings).toEqual([]);
  });
  test("rituals and ceremonies under their own disciplines", () => {
    const { sheet, warnings } = open(
      disciplinesSection({ blood_sorcery: "dots: 1\nrituals: [Ward against Ghouls]", oblivion: "dots: 1\nceremonies: [Gift of False Life]" }),
      "Caitiff",
    );
    expect(of(sheet, "blood_sorcery").rituals).toEqual([{ name: "Ward against Ghouls", level: null, note: null }]);
    expect(of(sheet, "oblivion").ceremonies).toEqual([{ name: "Gift of False Life", level: null, note: null }]);
    expect(warnings).toEqual([]);
  });
  test("power above dots, too many powers, rituals in the wrong place", () => {
    const { sheet, warnings } = open(
      disciplinesSection({ potence: "dots: 1\npowers:\n  - { name: Prowess, level: 2 }\n  - Lethal Body\nrituals: [Ward]" }),
    );
    expect(warnings.map((w) => w.code).sort()).toEqual(["misplaced-list", "power-level-high", "too-many-powers"]);
    expect(of(sheet, "potence").rituals).toEqual([{ name: "Ward", level: null, note: null }]);
  });
  test("bad dots fall back to 0", () => {
    const { sheet, warnings } = open(disciplinesSection({ potence: "dots: lots" }));
    expect(of(sheet, "potence").dots).toBe(0);
    expect(warnings[0].code).toBe("bad-number");
  });

  test("out of clan only warns above 0 dots", () => {
    const zero = open(disciplinesSection(), "Toreador");
    expect(zero.warnings.filter((w) => w.code === "out-of-clan")).toEqual([]);
    const one = open(disciplinesSection({ obfuscate: "dots: 1" }), "Toreador");
    expect(one.warnings.filter((w) => w.code === "out-of-clan").map((w) => w.path)).toEqual([["disciplines", "obfuscate"]]);
  });
});

describe("readSheet: a complete Disciplines section (1.04)", () => {
  test("missing Disciplines are named, in list order", () => {
    const t = sheetText(
      disciplinesSection()
        .replace(/  oblivion:\n    dots: 0\n    ceremonies: \[\]\n/, "")
        .replace(/  animalism:\n    dots: 0\n/, ""),
    );
    const r = readSheet(t);
    expect(!r.ok && r.error.message).toBe("Disciplines missing: Animalism, Oblivion. List all 12, with dots: 0 for any you haven't learned.");
    expect(!r.ok && r.error.line).toBe(4);
  });
  test("no disciplines section at all names all 12", () => {
    const r = readSheet("sheet: 1.04\nname: Ana\nclan: Brujah\n");
    expect(!r.ok && r.error.message).toMatch(/^Disciplines missing: Animalism, Auspex, Blood Sorcery, .*Thin-blood Alchemy\. /);
    expect(!r.ok && r.error.line).toBeNull();
  });
  test("short form is refused and quoted", () => {
    const r = readSheet(sheetText(disciplinesSection().replace("  auspex:\n    dots: 0", "  auspex: 1")));
    expect(!r.ok && r.error.message).toMatch(/^auspex: 1 is the old short form \(line \d+\)\. Write auspex: with dots: 1 on the line under it\.$/);
  });
  test("a Storyteller-made Discipline in short form is refused too", () => {
    expect(readSheet(sheetText(disciplinesSection() + "  bloodlust: 2\n")).ok).toBe(false);
  });
  test("blank entry and a map without dots need a dots: line", () => {
    for (const body of ["  presence:", "  presence:\n    powers: [Awe]"]) {
      const r = readSheet(sheetText(disciplinesSection().replace("  presence:\n    dots: 0", body)));
      expect(!r.ok && r.error.message).toMatch(/^presence needs a dots: line \(line \d+\)\.$/);
    }
  });
  test("odd spellings count as present; flow maps and long-form Storyteller-made Disciplines open", () => {
    const t = disciplinesSection({ bloodlust: "dots: 1" })
      .replace("  blood_sorcery:", "  Blood Sorcery:")
      .replace("  thin_blood_alchemy:", "  Thin-Blood Alchemy:")
      .replace("  auspex:\n    dots: 0", "  auspex: { dots: 1 }");
    expect(readSheet(sheetText(t)).ok).toBe(true);
  });
});

describe("readSheet: levels for rituals, ceremonies and formulae (1.04)", () => {
  test("rituals carry an optional level and note", () => {
    const r = open(
      disciplinesSection({ blood_sorcery: "dots: 2\nrituals:\n  - Ward against Ghouls\n  - name: Wake with Evening's Freshness\n    level: 1\n    note: my words" }),
      "Tremere",
    );
    expect(r.sheet.disciplines.find((d) => d.key === "blood_sorcery")!.rituals).toEqual([
      { name: "Ward against Ghouls", level: null, note: null },
      { name: "Wake with Evening's Freshness", level: 1, note: "my words" },
    ]);
    expect(r.warnings).toEqual([]);
  });
  test("a rite above the dots is a file note", () => {
    const r = open(disciplinesSection({ blood_sorcery: "dots: 1\nrituals:\n  - name: Big One\n    level: 3" }));
    expect(r.warnings.map((w) => [w.code, w.message])).toContainEqual(["rite-level-high", "Big One is level 3 but Blood Sorcery has 1 dots"]);
  });
  test("a single name instead of a list is still one item", () => {
    const r = open(disciplinesSection({ oblivion: "dots: 1\nceremonies: Gift of False Life" }), "Hecata");
    expect(r.sheet.disciplines.find((d) => d.key === "oblivion")!.ceremonies).toEqual([{ name: "Gift of False Life", level: null, note: null }]);
  });
});
