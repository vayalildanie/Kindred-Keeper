import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { disciplinesSection } from "@/lib/sheet/blank";
import { readLists, rebuildDisciplines } from "@/lib/sheet/disciplines-section";
import { readSheet } from "@/lib/sheet/read";
import { sheetText } from "./open";

const levels: Record<string, number> = { Awe: 1, Mesmerize: 2, "Cloud Memory": 1, Compel: 1 };
const levelOf = (n: string) => levels[n] ?? null;

/** The disciplines: section of `text`, from its line to the end. */
const section = (text: string) => text.slice(text.indexOf("disciplines:"));

describe("rebuilding the disciplines section", () => {
  it("adds a power under Dominate in the fixed layout", () => {
    const text = sheetText();
    const out = rebuildDisciplines(text, { dominate: { dots: 2, lists: { powers: [{ name: "Mesmerize", level: 2 }] } } }, levelOf);
    expect(section(out)).toBe(
      disciplinesSection({ dominate: "dots: 2\npowers:\n  - name: Mesmerize\n    level: 2" }),
    );
    expect(readSheet(out).ok).toBe(true);
  });

  it("orders entries by level; an entry with no level goes last", () => {
    const out = rebuildDisciplines(sheetText(), {
      dominate: { dots: 3, lists: { powers: [{ name: "Own Thing" }, { name: "Mesmerize", level: 2 }, { name: "Compel", level: 1 }] } },
    });
    expect(readLists(out)["dominate.powers"].map((e) => e.name)).toEqual(["Compel", "Mesmerize", "Own Thing"]);
  });

  it("keeps hand-added fields and puts name and level first", () => {
    const out = rebuildDisciplines(sheetText(), { dominate: { lists: { powers: [{ note: "ST approved", level: 2, name: "Mesmerize" }] } } });
    expect(section(out)).toContain("  dominate:\n    dots: 0\n    powers:\n      - name: Mesmerize\n        level: 2\n        note: ST approved\n");
  });

  it("expands a short-form entry with the level the list gives", () => {
    const text = sheetText(disciplinesSection({ presence: "dots: 2\npowers:\n  - Awe" }));
    const out = rebuildDisciplines(text, { dominate: { dots: 1 } }, levelOf);
    expect(section(out)).toContain("  presence:\n    dots: 2\n    powers:\n      - name: Awe\n        level: 1\n");
  });

  it("keeps rituals: [], ceremonies: [], formulae: [] for the rite Disciplines", () => {
    const out = rebuildDisciplines(sheetText(), { dominate: { dots: 1 } });
    expect(section(out)).toContain("  blood_sorcery:\n    dots: 0\n    rituals: []\n");
    expect(section(out)).toContain("  oblivion:\n    dots: 0\n    ceremonies: []\n");
    expect(section(out)).toContain("  thin_blood_alchemy:\n    dots: 0\n    formulae: []\n");
  });

  it("keeps method:, a Storyteller's own Discipline, and same-line comments", () => {
    const body = [
      "disciplines:",
      "  # a comment between entries may go",
      "  thin_blood_alchemy:",
      "    formulae: []",
      "    method: Athanor Corporis   # how she brews",
      "    dots: 1",
      "  animalism:   # the family gift",
      "    dots: 1   # one dot",
      "    powers:",
      "      - name: Sense the Beast   # first night",
      "        level: 1",
      ...["auspex", "blood_sorcery", "celerity", "dominate", "fortitude", "obfuscate", "oblivion", "potence", "presence", "protean"].map(
        (k) => `  ${k}:\n    dots: 0${k === "blood_sorcery" ? "\n    rituals: []" : k === "oblivion" ? "\n    ceremonies: []" : ""}`,
      ),
      "  bone_song:",
      "    dots: 2",
      "    powers:",
      "      - name: Marrow Hymn",
      "",
    ].join("\n");
    const text = sheetText(body, "Thin-blood");
    const out = rebuildDisciplines(text, { dominate: { dots: 1 } });
    const s = section(out);
    expect(s).toContain("  animalism:   # the family gift\n    dots: 1   # one dot\n    powers:\n      - name: Sense the Beast   # first night\n        level: 1\n");
    expect(s).toContain("  thin_blood_alchemy:\n    dots: 1\n    method: Athanor Corporis   # how she brews\n    formulae: []\n");
    expect(s.indexOf("  bone_song:")).toBeGreaterThan(s.indexOf("  thin_blood_alchemy:"));
    expect(s).toContain("  bone_song:\n    dots: 2\n    powers:\n      - name: Marrow Hymn\n");
    expect(s.indexOf("  animalism:")).toBeLessThan(s.indexOf("  auspex:"));
    expect(readSheet(out).ok).toBe(true);
  });

  it("leaves every byte outside the section alone, CRLF and BOM included", () => {
    const head = "﻿sheet: 1.05\r\nname: Ana   # her\r\nclan: Brujah\r\n\r\n# Disciplines below\r\n";
    const tail = "\r\n# trailing note\r\nmerits:\r\n  - name: Resources   # money\r\n    dots: 2\r\n";
    const text = head + disciplinesSection().replace(/\n/g, "\r\n") + tail;
    const out = rebuildDisciplines(text, { dominate: { dots: 1, lists: { powers: [{ name: "Compel", level: 1 }] } } });
    expect(out.startsWith(head + "disciplines:\r\n")).toBe(true);
    expect(out.endsWith(tail)).toBe(true);
    expect(out.replace(/\r\n/g, "").includes("\n")).toBe(false);
    expect(readSheet(out).ok).toBe(true);
  });

  it("throws on a file that doesn't open", () => expect(() => rebuildDisciplines("name: [", {})).toThrow());

  it("throws for a Discipline that isn't in the file", () => expect(() => rebuildDisciplines(sheetText(), { bone_song: { dots: 1 } })).toThrow());
});

describe("reading the lists", () => {
  it("reads every field and short forms", () => {
    const text = sheetText(disciplinesSection({ presence: "dots: 2\npowers:\n  - Awe\n  - name: Dread Gaze\n    level: 2\n    note: scary" }));
    const lists = readLists(text);
    expect(lists["presence.powers"]).toEqual([{ name: "Awe" }, { name: "Dread Gaze", level: 2, note: "scary" }]);
    expect(lists["blood_sorcery.rituals"]).toEqual([]);
    expect(lists["dominate.powers"]).toEqual([]);
  });
});

describe("final review fixes", () => {
  it("a field holding a list is refused, never written back as a quoted string", () => {
    const text = sheetText(
      disciplinesSection({ dominate: "dots: 2\npowers:\n  - name: Mesmerize\n    level: 2\n    dice: [Charisma, Intimidation]" }),
    );
    expect(() => rebuildDisciplines(text, { dominate: { dots: 2, lists: { powers: [] } } }, levelOf)).toThrow(/can't be/);
  });

  it("an extra key's block text keeps its blank lines and lines starting with #", () => {
    const notes = "notes: |\n  First paragraph.\n\n  # not a comment, part of the text\n  Last line.";
    const text = sheetText(disciplinesSection({ presence: `dots: 1\n${notes}` }));
    const out = rebuildDisciplines(text, { presence: { dots: 1, lists: { powers: [{ name: "Awe", level: 1 }] } } }, levelOf);
    const read = (t: string) => (parse(t) as { disciplines: { presence: { notes: string } } }).disciplines.presence.notes;
    expect(read(out)).toBe(read(text));
    expect(read(out)).toBe("First paragraph.\n\n# not a comment, part of the text\nLast line.\n");
  });
});
