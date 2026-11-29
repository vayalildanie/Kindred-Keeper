import { describe, expect, test } from "vitest";
import { ensureId, newId, setTrack, setTrackMax, setTracked, setTrait } from "@/lib/sheet/edit";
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
  test("newId has the kk- format", () => expect(newId()).toMatch(/^kk-[0-9a-f]{6}$/));
  test("edits never break a file readSheet accepts", () => {
    const r = readSheet(setTrackMax(base, "willpower", 7));
    expect(r.ok && r.sheet.tracking.willpower.max).toBe(7);
  });
  test("refuses to edit a file that cannot open", () => {
    expect(() => setTracked("name: A\n", "hunger", 2)).toThrow();
  });
});
