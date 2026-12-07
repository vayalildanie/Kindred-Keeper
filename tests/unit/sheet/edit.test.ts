import { describe, expect, test } from "vitest";
import { ensureId, newId, setBloodPotency, setClan, setDisciplineDots, setTrack, setTrackMax, setTracked, setTrait } from "@/lib/sheet/edit";
import { readSheet } from "@/lib/sheet/read";
import { disciplinesSection } from "@/lib/sheet/blank";
import { as104, sheetText } from "./open";

const D = disciplinesSection();
const crlf = (t: string) => t.replace(/\n/g, "\r\n");

const base0 = "# my vampire\nname: Ana   # she/her\nclan: Brujah\nattributes:\n  Stamina: 2   # tough\n";
const base = as104(base0);

describe("comment-preserving edits", () => {
  test("only the edited value changes", () => {
    expect(setTracked(base + "tracking:\n  hunger: 1  # fed\n", "hunger", 3)).toBe(base + "tracking:\n  hunger: 3  # fed\n");
  });
  test("nested tracked values", () => {
    const t = base + "tracking:\n  humanity:\n    rating: 7\n    stains: 0\n";
    expect(setTracked(t, "humanity.stains", 2)).toBe(base + "tracking:\n  humanity:\n    rating: 7\n    stains: 2\n");
  });
  test("missing tracking block is appended at the end", () => {
    expect(setTrack(base, "health", { superficial: 1, aggravated: 0 })).toBe(
      base + "tracking:\n  health:\n    superficial: 1\n    aggravated: 0\n",
    );
  });
  test("odd spelling edits that line, no duplicate key", () => {
    const out = setTrait(base, "attributes", "stamina", 3);
    expect(out).toContain("  Stamina: 3   # tough\n");
    expect(out).not.toMatch(/^\s*stamina:/m);
  });
  test("flow maps stay flow", () => {
    const t = base + "tracking:\n  health: { max: 5, superficial: 0, aggravated: 0 }\n";
    expect(setTrack(t, "health", { superficial: 2, aggravated: 1 })).toContain("health: { max: 5, superficial: 2, aggravated: 1 }");
  });
  test("max follows the formula only when it matched", () => {
    expect(setTrait(base + "tracking:\n  health: { max: 5 }\n", "attributes", "stamina", 3)).toContain("max: 6");
    expect(setTrait(base + "tracking:\n  health: { max: 8 }\n", "attributes", "stamina", 3)).toContain("max: 8");
  });
  test("a stored max that was never written stays unwritten", () => {
    expect(setTrait(base, "attributes", "stamina", 3)).not.toContain("max");
  });
  test("setTrackMax writes the max", () => {
    expect(setTrackMax(base + "tracking:\n  willpower: { max: 4 }\n", "willpower", 7)).toContain("willpower: { max: 7 }");
  });
  test("new section goes to its template place", () => {
    expect(setTrait(as104("name: A\nclan: B\nconvictions: [X]\n"), "skills", "brawl", 2)).toBe(as104("name: A\nclan: B\nskills:\n  brawl: 2\nconvictions: [X]\n"));
  });
  test("new key in an existing section is canonical and appended", () => {
    expect(setTrait(base, "attributes", "resolve", 2)).toBe(as104(base0 + "  resolve: 2\n"));
  });
  test("BOM and CRLF survive an edit", () => {
    const out = setTracked("\uFEFF" + crlf(as104("name: A\nclan: B\ntracking:\n  hunger: 1\n")), "hunger", 2);
    expect(out).toBe("\uFEFF" + crlf(as104("name: A\nclan: B\ntracking:\n  hunger: 2\n")));
  });
  test("long lines are not re-wrapped", () => {
    const long = "concept: " + "word ".repeat(40).trim() + "\n";
    expect(setTracked(as104("name: A\nclan: B\n") + long, "hunger", 2)).toContain(long);
  });
  test("ensureId keeps a valid id and adds one otherwise", () => {
    expect(ensureId(as104("name: A\nclan: B\ntracking:\n  id: kk-000aaa\n")).id).toBe("kk-000aaa");
    expect(ensureId(as104("name: A\nclan: B\n"), () => "kk-123abc")).toEqual({ id: "kk-123abc", text: as104("name: A\nclan: B\n") + "tracking:\n  id: kk-123abc\n" });
    expect(ensureId(as104("name: A\nclan: B\ntracking:\n  id: nope\n"), () => "kk-123abc").text).toContain("id: kk-123abc");
  });
  test("a blank value from the template gets filled in place", () => {
    expect(setTrait(as104("name: A\nclan: B\nattributes:\n  dexterity:   # fill me\n"), "attributes", "dexterity", 3)).toBe(
      as104("name: A\nclan: B\nattributes:\n  dexterity: 3   # fill me\n"),
    );
  });
  test("a blank max in the template's flow map", () => {
    const t = as104("name: A\nclan: B\ntracking:\n  health:    { max: , superficial: 0, aggravated: 0 }\n");
    expect(setTrackMax(t, "health", 6)).toBe(as104("name: A\nclan: B\ntracking:\n  health:    { max: 6, superficial: 0, aggravated: 0 }\n"));
  });
  test("an empty tracking: line gets its children", () => {
    expect(setTracked(as104("name: A\nclan: B\ntracking:\n"), "hunger", 2)).toBe(as104("name: A\nclan: B\ntracking:\n  hunger: 2\n"));
  });
  test("an empty tracking: line with a comment keeps the comment", () => {
    expect(setTracked(as104("name: A\nclan: B\ntracking:   # play\n"), "hunger", 2)).toBe(as104("name: A\nclan: B\ntracking:   # play\n  hunger: 2\n"));
    expect(setTracked(as104("name: A\nclan: B\ntracking:"), "hunger", 2)).toBe(as104("name: A\nclan: B\ntracking:\n  hunger: 2\n"));
  });
  test("a file without a final newline", () => {
    const t = as104("name: A\nclan: B\n");
    expect(setTracked(t.replace(/\n$/, ""), "hunger", 2)).toBe(t + "tracking:\n  hunger: 2\n");
  });
  test("final review C1: a new section after a | block scalar goes after the block", () => {
    const t = as104("name: A\nclan: B\nconcept: |\n  A poet.\nmerits:\n  Haven: 1\n");
    expect(setTrait(t, "attributes", "strength", 3)).toBe(as104("name: A\nclan: B\nconcept: |\n  A poet.\nattributes:\n  strength: 3\nmerits:\n  Haven: 1\n"));
  });
  test("final review C1: after a > block scalar before an extra section", () => {
    const t = `sheet: 1.05\nname: A\nclan: B\ndesire: >\n  Fame\n  and more\nnotes:\n  - x\n${D}`;
    const out = setTrait(t, "attributes", "strength", 3);
    expect(out).toBe(`sheet: 1.05\nname: A\nclan: B\ndesire: >\n  Fame\n  and more\nattributes:\n  strength: 3\nnotes:\n  - x\n${D}`);
  });
  test("final review C1: a |+ block at the end of the file is not changed", () => {
    const t = as104("name: A\nclan: B\nconcept: |+\n  keep\n\n");
    const out = setTracked(t, "hunger", 2);
    expect(out).toBe(t + "tracking:\n  hunger: 2\n");
    const r = readSheet(out);
    expect(r.ok && r.sheet.concept).toBe("keep");
  });
  test("final review I1: replacing a list-shaped id keeps the next line", () => {
    const out = ensureId(as104("name: A\nclan: B\ntracking:\n  id:\n    - a\n  hunger: 2\n"), () => "kk-abcdef").text;
    expect(out).toBe(as104("name: A\nclan: B\ntracking:\n  id: kk-abcdef\n  hunger: 2\n"));
  });
  test("final review I1/M3: a plain value replaced by a map keeps the next line, no trailing space", () => {
    expect(setTrack(as104("name: A\nclan: B\ntracking:\n  health: 5\n  hunger: 2\n"), "health", { superficial: 1, aggravated: 0 })).toBe(
      as104("name: A\nclan: B\ntracking:\n  health:\n    superficial: 1\n    aggravated: 0\n  hunger: 2\n"),
    );
    expect(setTrack(as104("name: A\nclan: B\ntracking:\n  health:\n    - 5\n  hunger: 2\n"), "health", { superficial: 1, aggravated: 0 })).toBe(
      as104("name: A\nclan: B\ntracking:\n  health:\n    superficial: 1\n    aggravated: 0\n  hunger: 2\n"),
    );
  });
  test("newId has the kk- format", () => expect(newId()).toMatch(/^kk-[0-9a-f]{6}$/));
  test("edits never break a file readSheet accepts", () => {
    const r = readSheet(setTrackMax(base, "willpower", 7));
    expect(r.ok && r.sheet.tracking.willpower.max).toBe(7);
  });
  test("refuses to edit a file that cannot open", () => {
    expect(() => setTracked("name: A\n", "hunger", 2)).toThrow();
  });
});

describe("setClan (v1.01)", () => {
  test("replaces the clan and keeps its comment", () => {
    expect(setClan(as104("name: A\nclan: Toreador   # artists\n"), "Banu Haqim")).toBe(as104("name: A\nclan: Banu Haqim   # artists\n"));
  });
  test("a two-word clan reads back as that clan", () => {
    const r = readSheet(setClan(as104("name: A\nclan: Toreador\n"), "The Ministry"));
    expect(r.ok && r.sheet.clan.key).toBe("ministry");
  });
});

describe("setBloodPotency", () => {
  test("replaces the value and keeps its comment", () => {
    expect(setBloodPotency(as104("name: A\nclan: B\nblood_potency: 1   # starts at 1\n"), 2)).toContain("blood_potency: 2   # starts at 1");
  });
  test("adds the line when it is missing, and reads back", () => {
    const r = readSheet(setBloodPotency(as104("name: A\nclan: Brujah\n"), 3));
    expect(r.ok && r.sheet.bloodPotency).toBe(3);
  });
});

describe("setDisciplineDots", () => {
  const file = (section: string) => sheetText(section, "Tremere");
  const sheetOf = (t: string) => {
    const r = readSheet(t);
    if (!r.ok) throw new Error(r.error.message);
    return r.sheet;
  };
  const dotsOf = (t: string, key: string) => sheetOf(t).disciplines.find((d) => d.key === key)?.dots;

  test("long form block: only dots changes", () => {
    const t = file(disciplinesSection({ presence: "dots: 2\npowers:\n  - Awe" }));
    expect(setDisciplineDots(t, "presence", 4)).toBe(file(disciplinesSection({ presence: "dots: 4\npowers:\n  - Awe" })));
  });
  test("comments on the Discipline line and the dots line are kept", () => {
    const t = file(disciplinesSection({ auspex: "dots: 1  # from my sire" }).replace("  auspex:\n", "  auspex:   # social\n"));
    expect(setDisciplineDots(t, "auspex", 3)).toBe(t.replace("dots: 1  # from my sire", "dots: 3  # from my sire"));
  });
  test("flow map stays flow", () => {
    const t = file(disciplinesSection().replace("  obfuscate:\n    dots: 0\n", "  obfuscate: { dots: 1, powers: [Cloak of Shadows] }\n"));
    expect(setDisciplineDots(t, "obfuscate", 2)).toBe(t.replace("{ dots: 1,", "{ dots: 2,"));
  });
  test("another spelling edits that entry, no duplicate", () => {
    const t = file(disciplinesSection({ blood_sorcery: "dots: 1\nrituals: []" }).replace("  blood_sorcery:", "  Blood Sorcery:"));
    const out = setDisciplineDots(t, "blood_sorcery", 2);
    expect(out).toBe(t.replace("  Blood Sorcery:\n    dots: 1", "  Blood Sorcery:\n    dots: 2"));
    expect(sheetOf(out).disciplines).toHaveLength(12);
  });
  test("zero keeps the Discipline listed", () => {
    const out = setDisciplineDots(file(disciplinesSection({ auspex: "dots: 1" })), "auspex", 0);
    expect(dotsOf(out, "auspex")).toBe(0);
    expect(sheetOf(out).disciplines).toHaveLength(12);
  });
  test("every other line is untouched", () => {
    const t = "# my vampire\n" + file(disciplinesSection({ presence: "dots: 2\npowers: [Awe]" }).replace("  presence:\n", "  presence:   # social\n")) + "tracking:\n  hunger: 2\n";
    const before = t.split("\n");
    const after = setDisciplineDots(t, "presence", 3).split("\n");
    expect(after).toHaveLength(before.length);
    const changed = after.flatMap((l, i) => (l === before[i] ? [] : [i]));
    expect(changed.map((i) => after[i])).toEqual(["    dots: 3"]);
  });
  test("a shape the editor doesn't change is refused", () => {
    expect(() => setDisciplineDots(file(disciplinesSection({ auspex: "dots: [1]" })), "auspex", 2)).toThrow(/auspex/);
  });
  test("a Discipline not in the file is refused", () => {
    expect(() => setDisciplineDots(file(disciplinesSection()), "bloodlust", 2)).toThrow(/bloodlust/);
  });
});
