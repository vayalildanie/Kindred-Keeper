import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { addAdvantage } from "@/lib/sheet/advantage-edits";
import { setNotes, setStoryText } from "@/lib/sheet/edit";
import { addConviction, addSpecialty } from "@/lib/sheet/list-edits";
import type { Sheet } from "@/lib/sheet/types";
import { exportFile, importText } from "@/lib/storage/import-file";
import { loadText } from "@/lib/storage/sheets";
import { FILE_EDITS } from "../../support/file-edits";
import { settings, slow } from "../../support/generated";
import { SAMPLES, openSheet, small } from "../../support/samples";

beforeEach(() => localStorage.clear());

/** The character after an export, an empty browser and an import. */
function there(text: string, includeReceipts = true): Sheet {
  const file = exportFile(text, "x", { includeReceipts }).text;
  localStorage.clear();
  const r = importText(file);
  if (r.kind !== "stored") throw new Error(`Import: ${r.kind}`);
  return openSheet(loadText(r.storageKey)!);
}
const closed = (s: Sheet) => ({
  ...s,
  receipts: s.receipts.map((r) => {
    const copy = { ...r };
    delete copy.open;
    return copy;
  }),
});
/** Import gives a character without an id a new one. */
const same = (got: Sheet, want: Sheet) =>
  expect(got).toEqual(want.tracking.id === null ? { ...want, tracking: { ...want.tracking, id: got.tracking.id } } : want);

describe("export, empty the browser, import", () => {
  it.each(SAMPLES)("$name, after random edits, with and without receipts", { timeout: slow(30_000) }, async ({ text }) => {
    await fc.assert(
      fc.property(fc.shuffledSubarray([...FILE_EDITS], { maxLength: 6 }), (chosen) => {
        let now = text;
        for (const e of chosen) {
          try {
            now = e.run(now, openSheet(now)) ?? now;
          } catch {
            // This character can't take that edit; every-edit.test.ts checks which may refuse.
          }
        }
        const want = closed(openSheet(now));
        same(there(now), want);
        same(there(now, false), { ...want, receipts: [] });
      }),
      settings(3),
    );
  });

  it("receipts survive, or are left out", () => {
    const text = SAMPLES.find((s) => s.name === "kitchen-sink")!.text;
    expect(there(text).receipts).toHaveLength(3);
    expect(there(text, false).receipts).toEqual([]);
  });
});

/** One line, as the app keeps a name: outer spaces off, inner runs made one space. Worked out here, not imported. */
const oneLine = (v: string) => v.split(/\s+/).filter(Boolean).join(" ");

/** Writes `v` in every free-text field, and checks each comes back. */
function everywhere(v: string) {
  const line = oneLine(v);
  let text = setNotes(small(), v);
  text = setStoryText(text, "concept", v);
  if (line) {
    text = addSpecialty(text, "craft", v);
    text = addAdvantage(text, "merits", { name: v, dots: 1, note: v, from: null });
    text = addConviction(text, v, v);
  }
  const s = there(text);
  expect([s.notes ?? "", s.concept ?? ""].map((x) => x.trim())).toEqual([v.trim(), v.trim()]);
  if (!line) return;
  expect(s.specialties.craft).toEqual([line]);
  expect(s.merits).toEqual([{ name: line, dots: 1, from: null, note: line }]);
  expect(s.convictions).toEqual([{ conviction: line, touchstone: line }]);
}

describe("awkward text in every free-text field", () => {
  it.each(["a: b", '"quoted"', "it's", "# not a comment", "a # b", "- item", "true", "null", "~", "007", "1.10", "é 💀", "{x}", "[x", "a, b", "&a *b", "%", "@x", "back\\slash", "one\n\n\n\ntwo", "ends:", "| x", "> x", "Ünïcode ñame", "x".repeat(900)])(
    "%j",
    (v) => everywhere(v),
  );

  it("5,000 characters of notes, line by line", () => {
    const notes = Array.from({ length: 100 }, (_, i) => `${i}: ${"word ".repeat(9)}`.trim()).join("\n").padEnd(5000, "x");
    expect(there(setNotes(small(), notes)).notes).toBe(notes);
  });

  it("an advantage's name is a YAML key, which can't pass 1,024 characters: refused, never half written", () => {
    expect(() => addAdvantage(small(), "merits", { name: "x".repeat(1100), dots: 1, note: "", from: null })).toThrow();
  });

  it("the character's own name", () => {
    for (const v of ["O'Hara: the \"Fox\"", "é 💀", "007", "true"]) expect(there(small().replace("name: Ana", `name: ${JSON.stringify(v)}`)).name).toBe(v);
  });

  it("any text at all", { timeout: slow(60_000) }, async () => {
    await fc.assert(fc.property(fc.string({ unit: "grapheme", maxLength: 40 }), everywhere), settings(100));
  });
});
