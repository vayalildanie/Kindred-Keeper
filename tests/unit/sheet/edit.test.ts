import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ensureId, newId, setBloodPotency, setClan, setDisciplineDots, setGeneration, setNotes, setStoryText, setTrack, setTrackMax, setTracked, setTrait } from "@/lib/sheet/edit";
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

describe("setNotes (1.09)", () => {
  const sample = "Night: #1\n\n  meet at dawn\n";

  test("inserts missing notes before tracking, preserves BOM/CRLF and following keys, and clears cleanly", () => {
    const start = "\uFEFF" + crlf(`sheet: 1.09\nname: Ana   # she/her\nclan: Brujah\n${D}tracking:\n  hunger: 1\n`);
    const written = setNotes(start, sample);
    expect(written.startsWith("\uFEFF")).toBe(true);
    expect(written).toContain("\r\n");
    expect(written.replace(/\r\n/g, "\n")).toContain("tracking:\n  hunger: 1\n");
    expect(written.indexOf("notes:")).toBeLessThan(written.indexOf("tracking:"));
    const r = readSheet(written);
    expect(r.ok && r.sheet.notes).toBe(sample);

    const cleared = setNotes(written, "");
    const r2 = readSheet(cleared);
    expect(r2.ok && r2.sheet.notes).toBe("");
    expect(cleared).toContain("tracking:\r\n  hunger: 1\r\n");
  });

  test("updates empty, quoted, and block scalars (|, |-, |+, >) preserving header comment and following key", () => {
    for (const initial of [
      "notes:\n",
      'notes: "old"   # keep\n',
      "notes: |   # keep\n  old line\n",
      "notes: |-\n  old line\n",
      "notes: |+\n  old line\n\n",
      "notes: >\n  folded line\n",
    ]) {
      const doc = `sheet: 1.09\nname: Ana\nclan: Brujah\n${initial}${D}`;
      const updated = setNotes(doc, sample);
      const r = readSheet(updated);
      expect(r.ok && r.sheet.notes, initial).toBe(sample);
      if (initial.includes("# keep")) expect(updated).toContain("# keep");
      expect(updated).toContain(D);
      const back = setNotes(updated, "simple");
      const r2 = readSheet(back);
      expect(r2.ok && r2.sheet.notes, initial).toBe("simple");
      if (initial.includes("# keep")) expect(back).toContain("# keep");
    }
  });

  test("refuses structured map or list notes without modifying text", () => {
    for (const bad of ["notes: { a: 1 }\n", "notes:\n  - one\n"]) {
      const doc = `sheet: 1.09\nname: Ana\nclan: Brujah\n${bad}${D}`;
      expect(() => setNotes(doc, "hello")).toThrow(/notes/);
    }
  });
});

describe("setStoryText (1.09)", () => {
  test.each([
    ["concept", ""],
    ["sire", "Dr. Vale: #2"],
    ["ambition", "Own the city"],
    ["desire", "Quiet night"],
  ] as const)("sets %s from missing or existing scalar, keeping comments", (field, val) => {
    const start = `sheet: 1.09\nname: Ana\nclan: Brujah\n${field}: Old   # keep\n${D}`;
    const updated = setStoryText(start, field, val);
    const r = readSheet(updated);
    expect(r.ok && r.sheet[field]).toBe(val === "" ? null : val);
    expect(updated).toContain("# keep");

    const missing = `sheet: 1.09\nname: Ana\nclan: Brujah\n${D}`;
    const inserted = setStoryText(missing, field, val || "Fallback");
    const r2 = readSheet(inserted);
    expect(r2.ok && r2.sheet[field]).toBe(val || "Fallback");
  });

  test("rejects newline/key injection and non-scalar field shapes", () => {
    const start = `sheet: 1.09\nname: Ana\nclan: Brujah\nsire: [a, b]\n${D}`;
    expect(() => setStoryText(start, "sire", "X")).toThrow(/sire/);
    const clean = `sheet: 1.09\nname: Ana\nclan: Brujah\n${D}`;
    const multi = setStoryText(clean, "concept", "Line 1\nclan: Ventrue");
    const r = readSheet(multi);
    expect(r.ok && r.sheet.clan.label).toBe("Brujah");
  });
});

describe("setStoryText reads back what it wrote (final review, v1.12)", () => {
  test.each(["|2-", ">2-", "|-2", "|2+", "|2"])("replacing a %s block leaves nothing of its header in the value", (header) => {
    const start = sheetText(`concept: ${header}   # keep\n  old\nsire: Celeste\n`);
    for (const value of ["new", "one\ntwo"]) {
      const out = setStoryText(start, "concept", value);
      const r = readSheet(out);
      expect(r.ok && r.sheet.concept).toBe(value);
      expect(r.ok && r.sheet.sire).toBe("Celeste");
      expect(out).toContain("   # keep\n");
    }
  });
});

describe("setNotes keeps every blank line (v1.12)", () => {
  const trackingAt = (t: string) => t.slice(t.indexOf("tracking:")).trimEnd();
  const starts: [string, string][] = [
    ["none", ""],
    ["empty", "notes:\n"],
    ["quoted", 'notes: "old"   # keep\n'],
    ["block", "notes: |   # keep\n  old\n"],
    ["stripped block", "notes: |-\n  old\n"],
    ["kept block", "notes: |+\n  old\n\n"],
    ["stripped block, digit first", "notes: |2-   # keep\n  old\n"],
    ["stripped block, digit last", "notes: |-2   # keep\n  old\n"],
    ["kept block, digit first", "notes: |2+\n  old\n\n"],
    ["folded block", "notes: >\n  old\n"],
    ["trailing spaces", "notes:     \n"],
  ];
  /** What stands between the notes and the next section: YAML counts blank lines there as part of a "|+" block. */
  const gaps: [string, string][] = [
    ["no gap", ""],
    ["a blank line", "\n"],
    ["two blank lines", "\n\n"],
    ["a line of spaces", "    \n"],
    ["a blank line and a comment", "\n# play\n"],
  ];
  const read = (text: string) => {
    const r = readSheet(text);
    if (!r.ok) throw new Error(r.error.message);
    return r.sheet.notes;
  };

  test.each(["\n", "\n\n\n", "a\n", "a\n\n\n", "\n\na", " a\n\n", "  \n", "a: #b\n\n"])("%j, wherever notes sit in the file", (value) => {
    for (const [name, notes] of starts) {
      for (const [gapName, gap] of [...gaps, ["last in the file", null] as const]) {
        const last = gap === null;
        for (const windows of [false, true]) {
          const where = `${name}, ${gapName}, ${windows ? "CRLF" : "LF"}`;
          const tracking = "tracking:\n  hunger: 1\n";
          const lf = last ? `${base}${tracking}${notes}`.trimEnd() : `${base}${notes}${gap}${tracking}`;
          const start = windows ? crlf(lf) : lf;
          const once = setNotes(start, value);
          expect(read(once), where).toBe(value);
          expect(read(setNotes(once, `${value}z`)), `${where}, second edit`).toBe(`${value}z`);
          if (notes.includes("# keep")) expect(once, where).toContain("# keep");
          if (!last) expect(trackingAt(once), where).toBe(trackingAt(start));
          else expect(once, where).toContain(windows ? crlf(tracking).trimEnd() : tracking.trimEnd());
          if (gap?.includes("#")) expect(once, where).toContain("# play");
          if (windows) expect(once.replace(/\r\n/g, ""), where).not.toContain("\n");
        }
      }
    }
  });

  test("notes that end in blank lines stay a readable block", () => {
    expect(setNotes(`${base}notes: old\ntracking:\n  hunger: 1\n`, "a\n\n")).toBe(`${base}notes: |+\n  a\n\ntracking:\n  hunger: 1\n`);
  });

  test("a filled-in template takes notes on several lines, after the example lines of an empty section", () => {
    const template = readFileSync(join(process.cwd(), "templates/character.yaml"), "utf8")
      .replace(/^name: +/m, "name: Ana ")
      .replace(/^clan: +/m, "clan: Brujah ");
    const out = setNotes(template, "First\n\nSecond\n\n");
    expect(read(out)).toBe("First\n\nSecond\n\n");
    expect(out.replace(/notes: \|\+\r?\n {2}First\r?\n\r?\n {2}Second\r?\n\r?\n/, "")).toBe(template.replace(/(# - Always repay a debt\r?\n)\r?\n/, "$1"));
  });

  test("indented comments right under notes stay comments: the text is quoted instead", () => {
    for (const start of ["notes:\n  # what happened\n", "notes: old\n  # what happened\n"]) {
      const out = setNotes(`${base}${start}tracking:\n  hunger: 1\n`, "a\nb\n\n");
      expect(out).toBe(`${base}notes: "a\\nb\\n\\n"\n  # what happened\ntracking:\n  hunger: 1\n`);
      expect(read(out)).toBe("a\nb\n\n");
    }
  });

  test("the blank line before the next section is still there after typing through blank lines", () => {
    const after = "\ntracking:\n  hunger: 1\n";
    const steps = ["a\n", "a\n\n", "a\n\n\n", "a\n\n\nb"];
    let text = `${base}notes: a\n${after}`;
    for (const value of steps) {
      text = setNotes(text, value);
      expect(text.endsWith(after), JSON.stringify(value)).toBe(true);
    }
    expect(text).toBe(`${base}notes: |-\n  a\n\n\n  b\n${after}`);
  });
});

describe("setGeneration (1.14)", () => {
  const gen = (t: string) => {
    const r = readSheet(t);
    if (!r.ok) throw new Error(r.error.message);
    return r.sheet.generation;
  };
  test("replaces the number and keeps its comment", () => {
    const t = as104("name: A\nclan: Brujah\ngeneration: 12   # by my sire\n");
    expect(setGeneration(t, 10)).toBe(t.replace("12", "10"));
    expect(setGeneration(crlf(t), 10)).toBe(crlf(t.replace("12", "10")));
  });
  test("fills a blank line, and adds a missing one after the clan", () => {
    const t = as104("name: A\nclan: Brujah\ngeneration:   # ask\nsire: Bo\n");
    expect(setGeneration(t, 13)).toBe(t.replace("generation:", "generation: 13"));
    const none = as104("name: A\nclan: Brujah\nsire: Bo\n");
    expect(setGeneration(none, 13)).toBe(none.replace("sire:", "generation: 13\nsire:"));
  });
  test("null blanks it and keeps the line and its comment", () => {
    const t = as104("name: A\nclan: Brujah\ngeneration: 12   # by my sire\nsire: Bo\n");
    expect(setGeneration(t, null)).toBe(t.replace("generation: 12", "generation:"));
    expect(gen(setGeneration(crlf(t), null))).toBeNull();
    const none = as104("name: A\nclan: Brujah\n");
    expect(setGeneration(none, null)).toBe(none);
  });
  test("a generation written as a section is refused", () => {
    expect(() => setGeneration(as104("name: A\nclan: Brujah\ngeneration:\n  number: 12\n"), 10)).toThrow("generation holds a section");
  });
});
