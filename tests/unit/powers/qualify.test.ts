import { describe, expect, it } from "vitest";
import { findEntry } from "@/lib/powers/list";
import { choicesFor, missingFor, missingForSheetItem, shortfalls, toChoose } from "@/lib/powers/qualify";
import { disciplinesSection } from "@/lib/sheet/blank";
import { readSheet } from "@/lib/sheet/read";
import { sheetText } from "../sheet/open";

/** A sheet with these Discipline bodies (unindented lines), for `clan`. */
function sheet(entries: Record<string, string>, clan = "Brujah") {
  const r = readSheet(sheetText(disciplinesSection(entries), clan));
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}
const entry = (name: string) => {
  const e = findEntry(name);
  if (!e) throw new Error(`${name} isn't in the list`);
  return e;
};

describe("what a power needs", () => {
  it("Enduring Beasts needs Animalism 1 until Animalism has a dot", () => {
    expect(missingFor(entry("Enduring Beasts"), sheet({}))).toEqual(["Animalism 1"]);
    expect(missingFor(entry("Enduring Beasts"), sheet({ animalism: "dots: 1" }))).toEqual([]);
  });

  it("Dementation names Obfuscate 2", () =>
    expect(missingFor(entry("Dementation"), sheet({ dominate: "dots: 2", obfuscate: "dots: 1" }))).toEqual(["Obfuscate 2"]));

  it("an or prerequisite: Cloud Memory or Forgetful Mind", () => {
    const e = { ...entry("Mesmerize"), prerequisite: "Cloud Memory or Forgetful Mind", amalgam: null };
    expect(missingFor(e, sheet({ dominate: "dots: 2" }))).toEqual(["Cloud Memory or Forgetful Mind"]);
    expect(missingFor(e, sheet({ dominate: "dots: 2\npowers:\n  - name: Forgetful Mind\n    level: 3" }))).toEqual([]);
  });

  it("Koldunic Sorcery needs clan Tzimisce; a Tzimisce has it", () => {
    expect(missingFor(entry("Koldunic Sorcery"), sheet({ blood_sorcery: "dots: 1\nrituals: []" }))).toEqual(["clan Tzimisce"]);
    expect(missingFor(entry("Koldunic Sorcery"), sheet({ blood_sorcery: "dots: 1\nrituals: []" }, "Tzimisce"))).toEqual([]);
  });

  it("a ritual named as a prerequisite counts when the sheet has it", () => {
    const e = { ...entry("Mesmerize"), prerequisite: "Wake with Evening's Freshness", amalgam: null };
    expect(missingFor(e, sheet({ blood_sorcery: "dots: 1\nrituals:\n  - name: Wake with Evening's Freshness\n    level: 1" }))).toEqual([]);
  });

  it("an unlisted power is checked by its own requires line", () => {
    const s = sheet({ auspex: "dots: 1" });
    expect(missingForSheetItem({ name: "Night Hunt", requires: "Auspex 2" }, s)).toEqual(["Auspex 2"]);
    expect(missingForSheetItem({ name: "Night Hunt", requires: null }, s)).toEqual([]);
  });

  it("a listed power is checked by the list, whatever its requires line says", () =>
    expect(missingForSheetItem({ name: "Enduring Beasts", requires: null }, sheet({}))).toEqual(["Animalism 1"]));
});

describe("what a dot can offer", () => {
  it("Dominate at level 2 offers level 1 and 2 powers not had, approved only, by level", () => {
    const s = sheet({ dominate: "dots: 2\npowers:\n  - name: Cloud Memory\n    level: 1" });
    const c = choicesFor(s, "dominate", "power", 2);
    expect(c.map((x) => x.entry.name)).not.toContain("Cloud Memory");
    expect(c.map((x) => x.entry.name)).toContain("Mesmerize");
    expect(c.every((x) => x.entry.level <= 2 && x.entry.approved && x.entry.discipline === "dominate")).toBe(true);
    expect(c.map((x) => x.entry.level)).toEqual([...c.map((x) => x.entry.level)].sort((a, b) => a - b));
    expect(c.find((x) => x.entry.name === "Dementation")?.missing).toEqual(["Obfuscate 2"]);
  });

  it("an unapproved entry is never offered", () =>
    expect(choicesFor(sheet({ animalism: "dots: 2" }), "animalism", "power", 2).map((x) => x.entry.name)).not.toContain("Atavism"));

  it("rituals are offered as rituals", () =>
    expect(choicesFor(sheet({ blood_sorcery: "dots: 1\nrituals: []" }), "blood_sorcery", "ritual", 1).every((x) => x.entry.kind === "ritual")).toBe(true));
});

describe("how many are left to choose", () => {
  it("Dominate 3 with one power → 2 powers; Blood Sorcery 2 with one ritual → 1 rite", () => {
    const s = sheet({
      dominate: "dots: 3\npowers:\n  - name: Cloud Memory\n    level: 1",
      blood_sorcery: "dots: 2\npowers:\n  - name: Corrosive Vitae\n    level: 1\n  - name: A Taste for Blood\n    level: 1\nrituals:\n  - name: Wake with Evening's Freshness\n    level: 1",
    });
    expect(toChoose(s, "dominate")).toEqual({ powers: 2, rites: 0 });
    expect(toChoose(s, "blood_sorcery")).toEqual({ powers: 0, rites: 1 });
  });

  it("Thin-blood Alchemy has formulae, never powers", () =>
    expect(toChoose(sheet({ thin_blood_alchemy: "dots: 2\nformulae: []" }, "Thin-blood"), "thin_blood_alchemy")).toEqual({ powers: 0, rites: 2 }));

  it("more powers than dots → 0", () =>
    expect(toChoose(sheet({ dominate: "dots: 1\npowers:\n  - name: Cloud Memory\n    level: 1\n  - name: Compel\n    level: 1" }), "dominate")).toEqual({ powers: 0, rites: 0 }));
});

describe("what the Lock reminder lists", () => {
  it("labels and lists what's missing", () =>
    expect(shortfalls(sheet({ dominate: "dots: 2\npowers:\n  - name: Dementation\n    level: 2" }))).toEqual([
      { label: "Dementation (Dominate 2)", needs: ["Obfuscate 2"] },
    ]));

  it("nothing missing → empty", () =>
    expect(shortfalls(sheet({ dominate: "dots: 2\npowers:\n  - name: Mesmerize\n    level: 2" }))).toEqual([]));
});
