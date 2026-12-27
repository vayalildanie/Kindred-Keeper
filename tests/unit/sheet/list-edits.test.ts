import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { disciplinesSection } from "@/lib/sheet/blank";
import { addAdvantage, removeAdvantage } from "@/lib/sheet/advantage-edits";
import { addConviction, addSpecialty, removeConviction, removeSpecialty } from "@/lib/sheet/list-edits";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

const HEAD = "sheet: 1.05   # the format\nname: Ana\nclan: Brujah\nskills:\n  craft: 2\n";
const TAIL = `\n# ---- blood powers\n${disciplinesSection()}\n# ---- play\ntracking:\n  hunger: 2   # hungry\n`;
const wrap = (section: string) => HEAD + section + TAIL;
const read = (text: string): Sheet => {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
};
const EOLS = [["LF", (t: string) => t], ["CRLF", (t: string) => t.replace(/\n/g, "\r\n")]] as const;
const TEMPLATE = readFileSync("templates/character.yaml", "utf8").replace(/\r\n/g, "\n").replace(/^name:.*$/m, "name: Ana").replace(/^clan:.*$/m, "clan: Brujah");
const MARGUERITE = readFileSync("schema/sheet-fixtures/full-toreador/input.yaml", "utf8").replace(/\r\n/g, "\n");

const AWKWARD = ["History: Rome", "a, b", "#1 fan", "C#", "1920", "yes", "null", "[x]", "- dash", '"Ace"', "it's", "100%", "2026-12-27", "é — ü"];

describe.each(EOLS)("specialties in the file (1.13, %s)", (_, eol) => {
  const add = (before: string, skill: string, name: string) => addSpecialty(eol(before), skill, name);

  it.each([
    ["a blank section, both comments kept", "specialties:  # c\n  # performance: [Singing]\n", "craft", "Sewing", "specialties:  # c\n  craft: [Sewing]\n  # performance: [Singing]\n"],
    ["another in the list", "specialties:\n  craft: [Sewing]  # c\n", "craft", "Carving", "specialties:\n  craft: [Sewing, Carving]  # c\n"],
    ["an empty list", "specialties:\n  craft: []\n", "craft", "Carving", "specialties:\n  craft: [Carving]\n"],
    ["a blank skill", "specialties:\n  craft:\n  brawl: [Boxing]\n", "craft", "Carving", "specialties:\n  craft: [Carving]\n  brawl: [Boxing]\n"],
    ["one written without brackets", "specialties:\n  craft: Sewing  # c\n", "craft", "Carving", "specialties:\n  craft: [Sewing, Carving]  # c\n"],
    ["a list with dashes", "specialties:\n  craft:\n    - Sewing # c\n  brawl: [Boxing]\n", "craft", "Carving", "specialties:\n  craft:\n    - Sewing # c\n    - Carving\n  brawl: [Boxing]\n"],
    ["another spelling of the skill", "specialties:\n  Animal Ken: [Dogs]\n", "animal_ken", "Cats", "specialties:\n  Animal Ken: [Dogs, Cats]\n"],
    ["a new skill", "specialties:\n  craft: [Sewing]  # c\n  # mine\n", "brawl", "Boxing", "specialties:\n  craft: [Sewing]  # c\n  brawl: [Boxing]\n  # mine\n"],
    ["a one-line section", "specialties: { craft: [Sewing] }  # c\n", "brawl", "Boxing", "specialties: { craft: [Sewing], brawl: [Boxing] }  # c\n"],
    ["an empty one-line section", "specialties: {}\n", "brawl", "Boxing", "specialties: { brawl: [Boxing] }\n"],
  ])("adds to %s", (_name, before, skill, name, after) => expect(add(wrap(before), skill, name)).toBe(eol(wrap(after))));

  it("adds the section where the template has it", () => expect(add(wrap(""), "craft", "Sewing")).toBe(eol(HEAD + "specialties:\n  craft: [Sewing]\n" + TAIL)));

  it("adds to the template itself, changing nothing else", () =>
    expect(add(TEMPLATE, "craft", "Sewing")).toBe(eol(TEMPLATE.replace("specialties:\n", "specialties:\n  craft: [Sewing]\n"))));

  it.each([
    ["Sewing", "[Carving, Design]"],
    ["Carving", "[Sewing, Design]"],
    ["Design", "[Sewing, Carving]"],
  ])("removes %s and keeps the others in order", (name, left) =>
    expect(removeSpecialty(eol(wrap("specialties:\n  craft: [Sewing, Carving, Design]  # c\n")), "craft", name)).toBe(eol(wrap(`specialties:\n  craft: ${left}  # c\n`))));

  it("removes one from a list with dashes", () =>
    expect(removeSpecialty(eol(wrap("specialties:\n  craft:\n    - Sewing # a\n    - Carving # b\n")), "craft", "sewing")).toBe(eol(wrap("specialties:\n  craft:\n    - Carving # b\n"))));

  it.each(["  craft: [Sewing]\n", "  craft: Sewing\n", "  craft:\n    - Sewing\n"])("removing the last one leaves the section blank (%j)", (line) => {
    const out = removeSpecialty(eol(wrap("specialties:\n" + line)), "craft", "Sewing");
    expect(out).toBe(eol(wrap("specialties:\n")));
    expect(read(out).specialties).toEqual({});
  });

  it("removes a whole skill from a one-line section", () =>
    expect(removeSpecialty(eol(wrap("specialties: { craft: [Sewing], brawl: [Boxing] }\n")), "craft", "Sewing")).toBe(eol(wrap("specialties: { brawl: [Boxing] }\n"))));
});

describe.each(EOLS)("convictions in the file (1.13, %s)", (_, eol) => {
  const add = (before: string, conviction: string, touchstone = "") => addConviction(eol(before), conviction, touchstone);
  const PAIR = "  - conviction: A\n    touchstone: T\n";

  it("adds the section where the template has it", () => expect(add(wrap(""), "A", "T")).toBe(eol(wrap("").replace("\n# ---- play", `convictions:\n${PAIR}\n# ---- play`))));

  it("adds to the template's blank section, comments kept", () => {
    expect(add(TEMPLATE, "A", "T")).toBe(eol(TEMPLATE.replace("\nconvictions:\n", `\nconvictions:\n${PAIR}`)));
    expect(add(TEMPLATE, "A")).toBe(eol(TEMPLATE.replace("\nconvictions:\n", "\nconvictions:\n  - A\n")));
  });

  it("adds a third, the others untouched", () => {
    const two = MARGUERITE.replace("Theo, my old pianist", "Theo, my old pianist  # c");
    expect(add(two, "A", "T")).toBe(eol(two.replace("  - Keep every promise I make on stage\n", `  - Keep every promise I make on stage\n${PAIR}`)));
  });

  it.each([
    ["dashes at the edge", "convictions:\n- A\n", "convictions:\n- A\n- B\n"],
    ["an empty list", "convictions: []  # c\n", "convictions:  # c\n  - B\n"],
    ["a one-line list", "convictions: [A]  # c\n", "convictions:  # c\n  - A\n  - B\n"],
    ["a single conviction", "convictions: A  # c\n", "convictions:  # c\n  - A\n  - B\n"],
    ["a single pair", "convictions: { conviction: A, touchstone: T }\n", `convictions:\n${PAIR}  - B\n`],
  ])("adds to %s", (_name, before, after) => expect(add(wrap(before), "B")).toBe(eol(wrap(after))));

  it.each([0, 1, 2])("removes number %i and leaves the others", (i) => {
    const items = ["  - conviction: A\n    touchstone: T   # t\n", "  - B  # b\n", "  - conviction: C\n"];
    expect(removeConviction(eol(wrap("convictions:\n" + items.join(""))), i)).toBe(eol(wrap("convictions:\n" + items.filter((_x, j) => j !== i).join(""))));
  });

  it("with two the same, the first stays", () => expect(removeConviction(eol(wrap("convictions:\n  - A  # first\n  - A  # second\n")), 1)).toBe(eol(wrap("convictions:\n  - A  # first\n"))));

  it.each(["convictions:\n  - A\n", "convictions: A\n", "convictions: [A]\n"])("removes the only one (%j)", (section) =>
    expect(read(removeConviction(eol(wrap(section)), 0)).convictions).toEqual([]));

  it("counts past blank lines in the list", () => expect(removeConviction(eol(wrap("convictions:\n  - \n  - A\n  - B\n")), 1)).toBe(eol(wrap("convictions:\n  - \n  - A\n"))));
});

describe("specialties and convictions, whatever is typed (1.13)", () => {
  it.each(AWKWARD)("keeps awkward text exactly as typed: %s", (v) => {
    expect(read(addSpecialty(wrap(""), "craft", v)).specialties.craft).toEqual([v]);
    expect(read(addSpecialty(wrap("specialties:\n  craft: [Sewing]\n"), "craft", v)).specialties.craft).toEqual(["Sewing", v]);
    expect(read(addSpecialty(wrap("specialties:\n  craft:\n    - Sewing\n"), "craft", v)).specialties.craft).toEqual(["Sewing", v]);
    expect(read(addConviction(wrap(""), v, "")).convictions).toEqual([{ conviction: v, touchstone: null }]);
    expect(read(addConviction(wrap(""), "A", v)).convictions).toEqual([{ conviction: "A", touchstone: v }]);
  });

  it("tidies spaces and line breaks", () => expect(read(addSpecialty(wrap(""), "craft", "  Oil \n  painting ")).specialties.craft).toEqual(["Oil painting"]));

  it("adding what is there already, or nothing, changes nothing", () => {
    const t = wrap("specialties:\n  craft: [Sewing]\n");
    expect(addSpecialty(t, "craft", " sewing ")).toBe(t);
    expect(addSpecialty(t, "craft", "  ")).toBe(t);
    expect(addConviction(t, " ", "T")).toBe(t);
  });

  it("works without a line break at the end, and keeps a BOM", () => {
    const t = "\uFEFF" + HEAD + disciplinesSection() + "convictions:\n  - A";
    expect(addConviction(t, "B", "")).toBe(`${t}\n  - B\n`);
    expect(read(addConviction(t.replace("\n  - A", ""), "B", "")).convictions).toEqual([{ conviction: "B", touchstone: null }]);
  });

  it("refuses rather than damaging the file", () => {
    const alias = `x: &x { craft: [Sewing] }\n${wrap("specialties: *x\n")}`;
    expect(() => addSpecialty(alias, "craft", "Carving")).toThrow("specialties can't be edited safely");
    expect(() => addSpecialty(wrap("specialties: Sewing\n"), "craft", "Carving")).toThrow("specialties can't be edited safely");
    expect(() => addConviction(wrap("convictions: [\n  A, # mine\n  ]\n"), "B", "")).toThrow("convictions can't be edited safely");
    expect(() => removeSpecialty(wrap("specialties:\n  craft: [Sewing]\n"), "craft", "Carving")).toThrow("Carving isn't in specialties");
    expect(() => removeSpecialty(wrap(""), "craft", "Carving")).toThrow("Carving isn't in specialties");
    expect(() => removeConviction(wrap("convictions:\n  - A\n"), 1)).toThrow("That conviction isn't in the file");
  });
});

describe("a list over several lines keeps its comments (1.13 review)", () => {
  const head = "sheet: 1.05\nname: Ana\nclan: Brujah\nskills:\n  craft: 2\n";
  const file = (section: string) => `${head}${section}\n${disciplinesSection()}`;
  const craft = file("specialties:\n  craft: [\n      Sewing, # s\n      # about carving\n      Carving, # c\n      Design # d, really\n    ]\n");

  it.each(["Sewing", "Carving", "Design"])("removing %s is refused rather than losing a comment", (name) =>
    expect(() => removeSpecialty(craft, "craft", name)).toThrow("specialties can't be edited safely"));

  it("a conviction and an only entry too", () => {
    expect(() => removeConviction(file("convictions: [\n  A, # a\n  B # b\n  ]\n"), 1)).toThrow("convictions can't be edited safely");
    expect(() => removeConviction(file("convictions: [\n  # only\n  A\n  ]\n"), 0)).toThrow("convictions can't be edited safely");
  });

  it("advantages: removing, and adding to an empty one", () => {
    const both = file("backgrounds: {\n  Herd: 1, # h\n  Haven: 2 # loft\n  }\n");
    for (const name of ["Herd", "Haven"]) expect(() => removeAdvantage(both, "backgrounds", name)).toThrow("backgrounds can't be edited safely");
    const empty = file("backgrounds: {\n  # none yet\n  }\n");
    expect(() => addAdvantage(empty, "backgrounds", { name: "Haven", dots: 2, note: "", from: null })).toThrow("backgrounds can't be edited safely");
  });

  it("without comments it still works", () =>
    expect(removeSpecialty(file("specialties:\n  craft: [\n      Sewing,\n      Carving,\n    ]\n"), "craft", "Carving")).toBe(
      file("specialties:\n  craft: [\n      Sewing,\n    ]\n"),
    ));
});
