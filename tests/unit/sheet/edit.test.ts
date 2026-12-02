import { describe, expect, test } from "vitest";
import { ensureId, newId, setClan, setDisciplineDots, setTrack, setTrackMax, setTracked, setTrait } from "@/lib/sheet/edit";
import { readSheet } from "@/lib/sheet/read";

const base = "# my vampire\nname: Ana   # she/her\nclan: Brujah\nattributes:\n  Stamina: 2   # tough\n";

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
    expect(setTrait("name: A\nclan: B\nconvictions: [X]\n", "skills", "brawl", 2)).toBe("name: A\nclan: B\nskills:\n  brawl: 2\nconvictions: [X]\n");
  });
  test("new key in an existing section is canonical and appended", () => {
    expect(setTrait(base, "attributes", "resolve", 2)).toBe(base + "  resolve: 2\n");
  });
  test("BOM and CRLF survive an edit", () => {
    const out = setTracked("﻿name: A\r\nclan: B\r\ntracking:\r\n  hunger: 1\r\n", "hunger", 2);
    expect(out).toBe("﻿name: A\r\nclan: B\r\ntracking:\r\n  hunger: 2\r\n");
  });
  test("long lines are not re-wrapped", () => {
    const long = "concept: " + "word ".repeat(40).trim() + "\n";
    expect(setTracked("name: A\nclan: B\n" + long, "hunger", 2)).toContain(long);
  });
  test("ensureId keeps a valid id and adds one otherwise", () => {
    expect(ensureId("name: A\nclan: B\ntracking:\n  id: kk-000aaa\n").id).toBe("kk-000aaa");
    expect(ensureId("name: A\nclan: B\n", () => "kk-123abc")).toEqual({ id: "kk-123abc", text: "name: A\nclan: B\ntracking:\n  id: kk-123abc\n" });
    expect(ensureId("name: A\nclan: B\ntracking:\n  id: nope\n", () => "kk-123abc").text).toContain("id: kk-123abc");
  });
  test("a blank value from the template gets filled in place", () => {
    expect(setTrait("name: A\nclan: B\nattributes:\n  dexterity:   # fill me\n", "attributes", "dexterity", 3)).toBe(
      "name: A\nclan: B\nattributes:\n  dexterity: 3   # fill me\n",
    );
  });
  test("a blank max in the template's flow map", () => {
    const t = "name: A\nclan: B\ntracking:\n  health:    { max: , superficial: 0, aggravated: 0 }\n";
    expect(setTrackMax(t, "health", 6)).toBe("name: A\nclan: B\ntracking:\n  health:    { max: 6, superficial: 0, aggravated: 0 }\n");
  });
  test("an empty tracking: line gets its children", () => {
    expect(setTracked("name: A\nclan: B\ntracking:\n", "hunger", 2)).toBe("name: A\nclan: B\ntracking:\n  hunger: 2\n");
  });
  test("an empty tracking: line with a comment keeps the comment", () => {
    expect(setTracked("name: A\nclan: B\ntracking:   # play\n", "hunger", 2)).toBe("name: A\nclan: B\ntracking:   # play\n  hunger: 2\n");
    expect(setTracked("name: A\nclan: B\ntracking:", "hunger", 2)).toBe("name: A\nclan: B\ntracking:\n  hunger: 2\n");
  });
  test("a file without a final newline", () => {
    expect(setTracked("name: A\nclan: B", "hunger", 2)).toBe("name: A\nclan: B\ntracking:\n  hunger: 2\n");
  });
  test("final review C1: a new section after a | block scalar goes after the block", () => {
    const t = "name: A\nclan: B\nconcept: |\n  A poet.\nmerits:\n  Haven: 1\n";
    expect(setTrait(t, "attributes", "strength", 3)).toBe("name: A\nclan: B\nconcept: |\n  A poet.\nattributes:\n  strength: 3\nmerits:\n  Haven: 1\n");
  });
  test("final review C1: after a > block scalar before an extra section", () => {
    const t = "name: A\nclan: B\ndesire: >\n  Fame\n  and more\nnotes:\n  - x\n";
    const out = setTracked(t, "hunger", 2);
    expect(out).toBe("name: A\nclan: B\ndesire: >\n  Fame\n  and more\ntracking:\n  hunger: 2\nnotes:\n  - x\n");
  });
  test("final review C1: a |+ block at the end of the file is not changed", () => {
    const t = "name: A\nclan: B\nconcept: |+\n  keep\n\n";
    const out = setTracked(t, "hunger", 2);
    expect(out).toBe(t + "tracking:\n  hunger: 2\n");
    const r = readSheet(out);
    expect(r.ok && r.sheet.concept).toBe("keep");
  });
  test("final review I1: replacing a list-shaped id keeps the next line", () => {
    const out = ensureId("name: A\nclan: B\ntracking:\n  id:\n    - a\n  hunger: 2\n", () => "kk-abcdef").text;
    expect(out).toBe("name: A\nclan: B\ntracking:\n  id: kk-abcdef\n  hunger: 2\n");
  });
  test("final review I1/M3: a plain value replaced by a map keeps the next line, no trailing space", () => {
    expect(setTrack("name: A\nclan: B\ntracking:\n  health: 5\n  hunger: 2\n", "health", { superficial: 1, aggravated: 0 })).toBe(
      "name: A\nclan: B\ntracking:\n  health:\n    superficial: 1\n    aggravated: 0\n  hunger: 2\n",
    );
    expect(setTrack("name: A\nclan: B\ntracking:\n  health:\n    - 5\n  hunger: 2\n", "health", { superficial: 1, aggravated: 0 })).toBe(
      "name: A\nclan: B\ntracking:\n  health:\n    superficial: 1\n    aggravated: 0\n  hunger: 2\n",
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
    expect(setClan("name: A\nclan: Toreador   # artists\n", "Banu Haqim")).toBe("name: A\nclan: Banu Haqim   # artists\n");
  });
  test("a two-word clan reads back as that clan", () => {
    const r = readSheet(setClan("name: A\nclan: Toreador\n", "The Ministry"));
    expect(r.ok && r.sheet.clan.key).toBe("ministry");
  });
});

describe("setDisciplineDots", () => {
  const head = "name: Ana\nclan: Tremere\ndisciplines:\n";
  const sheetOf = (t: string) => {
    const r = readSheet(t);
    if (!r.ok) throw new Error(r.error.message);
    return r.sheet;
  };
  const dotsOf = (t: string, key: string) => sheetOf(t).disciplines.find((d) => d.key === key)?.dots;

  test("short form", () => {
    const out = setDisciplineDots(head + "  auspex: 1\n", "auspex", 3);
    expect(out).toBe(head + "  auspex: 3\n");
    expect(dotsOf(out, "auspex")).toBe(3);
  });
  test("a comment on the line is kept", () => {
    expect(setDisciplineDots(head + "  auspex: 1  # from my sire\n", "auspex", 3)).toBe(head + "  auspex: 3  # from my sire\n");
  });
  test("long form block: only dots changes", () => {
    const t = head + "  presence:\n    dots: 2\n    powers:\n      - Awe\n";
    expect(setDisciplineDots(t, "presence", 4)).toBe(head + "  presence:\n    dots: 4\n    powers:\n      - Awe\n");
  });
  test("flow map stays flow", () => {
    const t = head + "  obfuscate: { dots: 1, powers: [Cloak of Shadows] }\n";
    expect(setDisciplineDots(t, "obfuscate", 2)).toBe(head + "  obfuscate: { dots: 2, powers: [Cloak of Shadows] }\n");
  });
  test("long form without dots gets dots, powers kept", () => {
    const out = setDisciplineDots(head + "  fortitude:\n    powers: [Resilience]\n", "fortitude", 2);
    const d = sheetOf(out).disciplines.find((x) => x.key === "fortitude")!;
    expect(d.dots).toBe(2);
    expect(d.powers.map((p) => p.name)).toEqual(["Resilience"]);
  });
  test("another spelling edits that entry, no duplicate", () => {
    const out = setDisciplineDots(head + "  Blood Sorcery: 1\n", "blood_sorcery", 2);
    expect(out).toBe(head + "  Blood Sorcery: 2\n");
    expect(sheetOf(out).disciplines).toHaveLength(1);
  });
  test("zero keeps the Discipline listed", () => {
    const out = setDisciplineDots(head + "  auspex: 1\n", "auspex", 0);
    expect(out).toBe(head + "  auspex: 0\n");
    expect(sheetOf(out).disciplines.map((d) => d.key)).toEqual(["auspex"]);
  });
  test("every other line is untouched", () => {
    const t = "# my vampire\n" + head + "  auspex: 1\n  presence:   # social\n    dots: 2\n    powers: [Awe]\ntracking:\n  hunger: 2\n";
    const before = t.split("\n");
    const after = setDisciplineDots(t, "presence", 3).split("\n");
    expect(after).toHaveLength(before.length);
    const changed = after.flatMap((l, i) => (l === before[i] ? [] : [i]));
    expect(changed.map((i) => after[i])).toEqual(["    dots: 3"]);
  });
  test("a shape the editor doesn't change is refused", () => {
    expect(() => setDisciplineDots(head + "  auspex: [1]\n", "auspex", 2)).toThrow(/auspex/);
  });
  test("a Discipline not in the file is refused", () => {
    expect(() => setDisciplineDots(head + "  auspex: 1\n", "celerity", 2)).toThrow(/celerity/);
  });
});
