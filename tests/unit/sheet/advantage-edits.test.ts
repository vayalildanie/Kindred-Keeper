import { describe, expect, test } from "vitest";
import { removeAdvantage } from "@/lib/sheet/advantage-edits";
import { disciplinesSection } from "@/lib/sheet/blank";
import { undoLast } from "@/lib/sheet/changes";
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
