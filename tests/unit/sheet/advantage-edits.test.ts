import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { addAdvantage, editAdvantage, removeAdvantage, type NewAdvantage } from "@/lib/sheet/advantage-edits";
import { disciplinesSection } from "@/lib/sheet/blank";
import { redoReceipt, undoLast } from "@/lib/sheet/changes";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, withoutReceipts } from "@/lib/sheet/receipts";
import { diffStory } from "@/lib/sheet/story-changes";

const D = disciplinesSection();
const wrap = (body: string) => `sheet: 1.09\nname: Ana\nclan: Brujah\n${body}${D}`;

describe("removeAdvantage (1.09)", () => {
  test.each(["merits", "backgrounds", "loresheets", "flaws"] as const)(
    "removes an entry from %s (short, inline flow, and long with comments/unknown fields)",
    (section) => {
      const start = wrap(
        `${section}:\n` +
          `  First: 1\n` +
          `  Middle: { dots: 2, from: predator, note: keep }   # inline\n` +
          `  Last:\n` +
          `    dots: 3   # dots comment\n` +
          `    custom_key: preserved\n`,
      );
      const afterMid = removeAdvantage(start, section, "Middle");
      const r1 = readSheet(afterMid);
      expect(r1.ok && r1.sheet[section].map((x) => x.name)).toEqual(["First", "Last"]);
      expect(afterMid).toContain("custom_key: preserved");

      const afterFirst = removeAdvantage(afterMid, section, "First");
      const r2 = readSheet(afterFirst);
      expect(r2.ok && r2.sheet[section].map((x) => x.name)).toEqual(["Last"]);

      const afterLast = removeAdvantage(afterFirst, section, "Last");
      const r3 = readSheet(afterLast);
      expect(r3.ok && r3.sheet[section]).toEqual([]);
    },
  );

  test("handles flow-map sections, punctuated names, and same name in two sections", () => {
    const start = wrap(
      'merits: { "Contacts (Dr. Vale: #2)": 2, Allies: 1 }\n' +
        "flaws:\n  Allies: 1\n",
    );
    const out1 = removeAdvantage(start, "merits", "Contacts (Dr. Vale: #2)");
    const r1 = readSheet(out1);
    expect(r1.ok && r1.sheet.merits.map((x) => x.name)).toEqual(["Allies"]);
    expect(r1.ok && r1.sheet.flaws.map((x) => x.name)).toEqual(["Allies"]);

    const out2 = removeAdvantage(out1, "merits", "Allies");
    const r2 = readSheet(out2);
    expect(r2.ok && r2.sheet.merits).toEqual([]);
    expect(r2.ok && r2.sheet.flaws.map((x) => x.name)).toEqual(["Allies"]);
  });

  test("restores exact original bytes (BOM, CRLF, comments, ordering) on undo", () => {
    const start =
      "\uFEFF" +
      wrap(
        "# header comment\n" +
          "backgrounds:\n" +
          "  Resources: 2   # income\n" +
          "  Herd:\n" +
          "    dots: 1\n" +
          "    from: predator   # night shift\n" +
          "# between sections\n" +
          "flaws:\n" +
          "  Prey Exclusion: 1\n",
      ).replace(/\n/g, "\r\n");

    const after = removeAdvantage(start, "backgrounds", "Herd");
    const diff = diffStory(start, after);
    const withReceipt = writeReceipts(after, [
      { no: 1, time: "2026-12-10T16:00", kind: "edit", input: "editing", result: "Edited", changes: diff },
    ]);
    const undone = undoLast(withReceipt);
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(withoutReceipts(undone.text)).toBe(withoutReceipts(start));
  });

  test("refuses missing or ambiguous duplicate entries", () => {
    const start = wrap("merits:\n  Allies: 1\n");
    expect(() => removeAdvantage(start, "merits", "Herd")).toThrow(/Herd/);
    const dup = wrap("merits:\n  Allies: 1\n  allies: 2\n");
    expect(() => removeAdvantage(dup, "merits", "Allies")).toThrow(/Allies/);
  });
});

describe.each([["LF", "\n"], ["CRLF", "\r\n"]])("addAdvantage (1.13, %s)", (_, eol) => {
  const haven = (more: Partial<NewAdvantage> = {}): NewAdvantage => ({ name: "Haven", dots: 2, note: "", from: null, ...more });
  const lines = (t: string) => t.replace(/\r\n/g, "\n").replace(/\n/g, eol);
  const own = (section: string) => wrap(`${section}\n# powers\n`);
  const TEMPLATE = readFileSync("templates/character.yaml", "utf8").replace(/\r\n/g, "\n").replace(/^name:.*$/m, "name: Ana").replace(/^clan:.*$/m, "clan: Brujah");
  const BACK = "backgrounds:\n  Contacts (Musicians): 2   # Theo's band\n  Herd: { dots: 1, from: predator }\n";

  test.each<[string, "backgrounds" | "loresheets" | "flaws", string, NewAdvantage, string]>([
    ["no section", "backgrounds", "merits:\n  Beautiful: 2\n", haven(), "merits:\n  Beautiful: 2\nbackgrounds:\n  Haven: 2\n"],
    ["a blank section", "backgrounds", "backgrounds:  # c\n  # Resources: 2\n", haven(), "backgrounds:  # c\n  Haven: 2\n  # Resources: 2\n"],
    ["with others", "backgrounds", BACK, haven(), `${BACK}  Haven: 2\n`],
    ["with a note", "backgrounds", BACK, haven({ note: "Loft above the bakery" }), `${BACK}  Haven: { dots: 2, note: Loft above the bakery }\n`],
    ["bought in play", "backgrounds", BACK, haven({ from: "play" }), `${BACK}  Haven: { dots: 2, from: play }\n`],
    ["bought in play, with a note", "backgrounds", BACK, haven({ from: "play", note: "Loft" }), `${BACK}  Haven: { dots: 2, from: play, note: Loft }\n`],
    ["an empty one-line section", "loresheets", "loresheets: {}  # c\n", haven({ name: "Week of Nightmares", dots: 1 }), "loresheets: { Week of Nightmares: 1 }  # c\n"],
    ["a one-line section", "flaws", "flaws: { Enemy: 1 }\n", haven({ name: "Stalker", dots: 1 }), "flaws: { Enemy: 1, Stalker: 1 }\n"],
  ])("%s", (_name, section, before, entry, after) => expect(addAdvantage(lines(own(before)), section, entry)).toBe(lines(own(after))));

  test("adds to the template, changing nothing else", () =>
    expect(addAdvantage(lines(TEMPLATE), "backgrounds", haven())).toBe(lines(TEMPLATE.replace("\nbackgrounds:\n", "\nbackgrounds:\n  Haven: 2\n"))));
});

describe("addAdvantage, whatever is typed (1.13)", () => {
  const add = (text: string, name: string, more: Partial<NewAdvantage> = {}) => addAdvantage(text, "backgrounds", { name, dots: 2, note: "", from: null, ...more });
  const back = (text: string) => {
    const r = readSheet(text);
    return r.ok ? r.sheet.backgrounds : r.error.message;
  };

  test.each([
    "History: Rome", "a, b", "#1 fan", "C#", "1920", "yes", "null", "[x]", "- dash", '"Ace"', "it's", "100%", "2026-12-27", "é — ü", 'Ally: "Ace"', "Enemy (the Sheriff)",
  ])("keeps %s exactly as typed, as a name and as a note", (v) => {
    for (const start of [wrap(""), wrap("backgrounds: { Herd: 1 }\n"), wrap("backgrounds:\n  Herd: 1\n")]) {
      expect(back(add(start, v)).at(-1)).toEqual({ name: v, dots: 2, from: null, note: null });
      expect(back(add(start, v, { note: v, from: "play" })).at(-1)).toEqual({ name: v, dots: 2, from: "play", note: v });
      expect(removeAdvantage(add(start, v), "backgrounds", v)).toContain("name: Ana");
    }
  });

  test("tidies spaces and keeps dots from 1 to 6", () => {
    expect(back(add(wrap(""), "  My \n haven ", { dots: 9, note: "  a  b " }))).toEqual([{ name: "My haven", dots: 6, from: null, note: "a b" }]);
    expect(back(add(wrap(""), "Haven", { dots: 0 }))).toMatchObject([{ dots: 1 }]);
  });

  test("refuses a name that's there, whatever the capitals, no name, and a section it can't read", () => {
    const start = wrap("backgrounds:\n  Haven: 2\n");
    expect(() => add(start, " haven ")).toThrow("haven is already in backgrounds");
    expect(() => add(start, "  ")).toThrow("An advantage needs a name");
    expect(() => add(wrap("backgrounds:\n  - Haven\n"), "Herd")).toThrow("backgrounds can't be edited safely");
  });

  test("undo and redo, with no section before", () => {
    const before = wrap("");
    const after = add(before, "Haven", { from: "play" });
    const text = writeReceipts(after, [{ no: 1, time: "2026-12-27T21:00", kind: "edit", input: "e", result: "r", changes: diffStory(before, after) }]);
    const undone = undoLast(text);
    expect(undone).toMatchObject({ ok: true, text: before });
    if (undone.ok) expect(redoReceipt(undone.text, undone.undone)).toMatchObject({ ok: true, text });
  });
});

describe("editAdvantage (1.14)", () => {
  const list = (t: string, section: "backgrounds" | "flaws" | "merits" = "backgrounds") => {
    const r = readSheet(t);
    if (!r.ok) throw new Error(r.error.message);
    return r.sheet[section];
  };
  const crlf = (t: string) => t.replace(/\n/g, "\r\n");

  test.each([
    ["short", "  Haven: 2 # by the river\n", "  Haven: 4 # by the river\n"],
    ["one line", "  Haven: { dots: 2, from: predator, note: x }  # c\n", "  Haven: { dots: 4, from: predator, note: x }  # c\n"],
    ["a block", "  Haven:\n    # mine\n    dots: 2   # c\n    custom: 1\n", "  Haven:\n    # mine\n    dots: 4   # c\n    custom: 1\n"],
    ["blank", "  Haven:   # ask\n", "  Haven: 4   # ask\n"],
  ])("dots, %s: only the number changes", (_shape, from, to) => {
    const at = (body: string) => wrap(`backgrounds:\n  # above\n  Herd: 1\n${body}  Mask: 1\n`);
    expect(editAdvantage(at(from), "backgrounds", "Haven", { dots: 4 })).toBe(at(to));
    expect(editAdvantage(crlf(at(from)), "backgrounds", " haven", { dots: 4 })).toBe(crlf(at(to)));
  });

  test("a section on one line", () => {
    const at = (n: number, name = "Haven") => wrap(`backgrounds: { Herd: 1, ${name}: ${n}, Mask: 1 }\n`);
    expect(editAdvantage(at(2), "backgrounds", "Haven", { dots: 3 })).toBe(at(3));
    expect(editAdvantage(at(2), "backgrounds", "Haven", { name: "Loft" })).toBe(at(2, "Loft"));
  });

  test("dots stay from 1 to 6", () => {
    const t = wrap("backgrounds:\n  Haven: 2\n");
    expect(list(editAdvantage(t, "backgrounds", "Haven", { dots: 0 }))[0].dots).toBe(1);
    expect(list(editAdvantage(t, "backgrounds", "Haven", { dots: 9 }))[0].dots).toBe(6);
  });

  test("a name keeps its dots, note, origin, comments and place", () => {
    const at = (name: string) => wrap(`backgrounds:\n  Herd: 1\n  ${name}: { dots: 2, from: predator, note: x }  # c\n  Mask: 1\n`);
    expect(editAdvantage(at("Haven"), "backgrounds", "Haven", { name: "  Safe   House " })).toBe(at("Safe House"));
    expect(editAdvantage(crlf(at("Haven")), "backgrounds", "Haven", { name: "Safe House" })).toBe(crlf(at("Safe House")));
    expect(editAdvantage(at("haven"), "backgrounds", "haven", { name: "Haven" })).toBe(at("Haven"));
    const both = editAdvantage(at("Haven"), "backgrounds", "Haven", { name: "Loft", dots: 5 });
    expect(list(both)[1]).toEqual({ name: "Loft", dots: 5, from: "predator", note: "x" });
  });

  test.each(["Enemy: the Sheriff", "#1 fan", "yes", "13", "Ana's \"friend\"", "a, b"])("the name %s reads back exactly", (name) => {
    const once = editAdvantage(wrap("flaws:\n  Enemy: 1\n"), "flaws", "Enemy", { name });
    expect(list(once, "flaws")).toEqual([{ name, dots: 1, from: null, note: null }]);
    const again = editAdvantage(once, "flaws", name, { name: "Enemy", dots: 2 });
    expect(list(again, "flaws")).toEqual([{ name: "Enemy", dots: 2, from: null, note: null }]);
  });

  test("refuses a blank name, a taken one, one that's there twice, and one that isn't there", () => {
    const t = wrap("merits:\n  Mask: 1\nbackgrounds:\n  Haven: 2\n  Herd: 1\n");
    expect(() => editAdvantage(t, "backgrounds", "Haven", { name: "  " })).toThrow("An advantage needs a name");
    expect(() => editAdvantage(t, "backgrounds", "Haven", { name: "HERD" })).toThrow("HERD is already in backgrounds");
    expect(list(editAdvantage(t, "backgrounds", "Haven", { name: "Mask" }))[0].name).toBe("Mask");
    expect(() => editAdvantage(t, "backgrounds", "Loft", { dots: 2 })).toThrow("Loft isn't in backgrounds");
    expect(() => editAdvantage(t, "flaws", "Loft", { dots: 2 })).toThrow("Loft isn't in flaws");
    expect(() => editAdvantage(wrap("backgrounds:\n  Haven: 2\n  haven: 1\n"), "backgrounds", "Haven", { dots: 3 })).toThrow("more than once");
  });

  test("addAdvantage takes from: thin_blood (1.14)", () => {
    const t = addAdvantage(wrap(""), "merits", { name: "Day Drinker", dots: 1, note: "", from: "thin_blood" });
    expect(list(t, "merits")).toEqual([{ name: "Day Drinker", dots: 1, from: "thin_blood", note: null }]);
  });
});

describe("editAdvantage: spellings that differ by a space, hyphen or underscore (1.14 patch)", () => {
  const TWO = wrap("merits:\n  Iron Gullet: 3  # first\n  Iron-Gullet: 1  # second\n  Iron_Gullet: { dots: 2, note: x }\n  iron gullet s: { note: y }\n  iron-gullet s: { note: z }  # last\n");
  test.each([
    ["Iron Gullet", "Iron Gullet: 3  # first", "Iron Gullet: 5  # first"],
    ["Iron-Gullet", "Iron-Gullet: 1  # second", "Iron-Gullet: 5  # second"],
    ["Iron_Gullet", "{ dots: 2, note: x }", "{ dots: 5, note: x }"],
    ["iron-gullet s", "{ note: z }  # last", "{ note: z, dots: 5 }  # last"],
  ])("%s: only its own dots change", (name, from, to) => {
    expect(editAdvantage(TWO, "merits", name, { dots: 5 })).toBe(TWO.replace(from, to));
  });
  test("a blank value beside its twin", () => {
    const text = wrap("merits:\n  Iron Gullet: 3\n  Iron-Gullet:  # none yet\n");
    expect(editAdvantage(text, "merits", "Iron-Gullet", { dots: 2 })).toBe(text.replace("Iron-Gullet:  #", "Iron-Gullet: 2  #"));
  });
  test("name and dots together", () => {
    expect(editAdvantage(TWO, "merits", "Iron-Gullet", { name: "Bond", dots: 4 })).toBe(TWO.replace("Iron-Gullet: 1", "Bond: 4"));
  });
});
