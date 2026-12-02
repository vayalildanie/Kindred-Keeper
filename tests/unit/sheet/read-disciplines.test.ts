import { describe, expect, test } from "vitest";
import { disciplinesSection } from "@/lib/sheet/blank";
import { open } from "./open";

describe("readSheet: disciplines", () => {
  test("short and long forms, file order kept", () => {
    const { sheet, warnings } = open(
      "disciplines:\n  potence: 1\n  celerity:\n    dots: 2\n    powers:\n      - Cat's Grace\n      - name: Fleetness\n        level: 2\n        pool: Dexterity + Celerity\n",
    );
    expect(sheet.disciplines.map((d) => [d.key, d.label, d.dots])).toEqual([["potence", "Potence", 1], ["celerity", "Celerity", 2]]);
    expect(sheet.disciplines[1].powers).toEqual([
      { name: "Cat's Grace", level: null, pool: null, rouse: null, requires: null, note: null },
      { name: "Fleetness", level: 2, pool: "Dexterity + Celerity", rouse: null, requires: null, note: null },
    ]);
    expect(warnings).toEqual([]);
  });
  test("multi-word labels", () => {
    const { sheet } = open("disciplines:\n  Blood Sorcery: 1\n  thin_blood_alchemy: 1\n", "Caitiff");
    expect(sheet.disciplines.map((d) => [d.key, d.label])).toEqual([["blood_sorcery", "Blood Sorcery"], ["thin_blood_alchemy", "Thin-blood Alchemy"]]);
  });
  test("out of clan is flagged, never refused", () => {
    const { sheet, warnings } = open("disciplines:\n  dominate: 1\n");
    expect(sheet.disciplines[0]).toMatchObject({ key: "dominate", dots: 1, outOfClan: true });
    expect(warnings.map((w) => [w.code, w.line])).toEqual([["out-of-clan", 5]]);
  });
  test("caitiff never flagged; thin-blood flags all but alchemy", () => {
    expect(open("disciplines:\n  dominate: 1\n", "Caitiff").sheet.disciplines[0].outOfClan).toBe(false);
    const t = open("disciplines:\n  thin_blood_alchemy:\n    dots: 1\n    method: Athanor Corporis\n    formulae: [Far Reach]\n  auspex: 1\n", "Thin-blood");
    expect(t.sheet.disciplines.map((d) => d.outOfClan)).toEqual([false, true]);
    expect(t.sheet.disciplines[0]).toMatchObject({ method: "Athanor Corporis", formulae: ["Far Reach"] });
  });
  test("unknown discipline kept as written, no warning, no flag", () => {
    const { sheet, warnings } = open("disciplines:\n  Vicissitude: 2\n");
    expect(sheet.disciplines[0]).toMatchObject({ key: "vicissitude", label: "Vicissitude", dots: 2, outOfClan: false });
    expect(warnings).toEqual([]);
  });
  test("rituals and ceremonies under their own disciplines", () => {
    const { sheet, warnings } = open("disciplines:\n  blood_sorcery:\n    dots: 1\n    rituals: [Ward against Ghouls]\n  oblivion:\n    dots: 1\n    ceremonies: [Gift of False Life]\n", "Caitiff");
    expect(sheet.disciplines[0].rituals).toEqual(["Ward against Ghouls"]);
    expect(sheet.disciplines[1].ceremonies).toEqual(["Gift of False Life"]);
    expect(warnings).toEqual([]);
  });
  test("power above dots, too many powers, rituals in the wrong place", () => {
    const { sheet, warnings } = open("disciplines:\n  potence:\n    dots: 1\n    powers:\n      - { name: Prowess, level: 2 }\n      - Lethal Body\n    rituals: [Ward]\n");
    expect(warnings.map((w) => w.code).sort()).toEqual(["misplaced-list", "power-level-high", "too-many-powers"]);
    expect(sheet.disciplines[0].rituals).toEqual(["Ward"]);
  });
  test("bad dots fall back to 0", () => {
    const { sheet, warnings } = open("disciplines:\n  potence: lots\n");
    expect(sheet.disciplines[0].dots).toBe(0);
    expect(warnings[0].code).toBe("bad-number");
  });

  test("out of clan only warns above 0 dots", () => {
    const zero = open(disciplinesSection(), "Toreador");
    expect(zero.warnings.filter((w) => w.code === "out-of-clan")).toEqual([]);
    const one = open(disciplinesSection({ obfuscate: "dots: 1" }), "Toreador");
    expect(one.warnings.filter((w) => w.code === "out-of-clan").map((w) => w.path)).toEqual([["disciplines", "obfuscate"]]);
  });
});
