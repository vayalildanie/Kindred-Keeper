// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as advantageEdits from "@/lib/sheet/advantage-edits";
import * as sections from "@/lib/sheet/disciplines-section";
import * as edits from "@/lib/sheet/edit";
import * as listEdits from "@/lib/sheet/list-edits";
import { FILE_EDITS, damage } from "../../support/file-edits";
import { settings, slow } from "../../support/generated";
import { SAMPLES, openSheet } from "../../support/samples";

const windows = (text: string) => `\uFEFF${text.replace(/^\uFEFF/, "").replace(/\r?\n/g, "\r\n")}`;

/** An edit's result, or null when it doesn't apply or refuses. */
function attempt(e: (typeof FILE_EDITS)[number], text: string): string | null {
  const sheet = openSheet(text);
  try {
    return e.run(text, sheet);
  } catch (error) {
    if (error instanceof Error && !(error instanceof TypeError)) return null;
    throw error;
  }
}

it("the table has every exported edit", () => {
  // The parts edits are made of, and readers.
  const helpers = ["load", "done", "splice", "columnOf", "afterPair", "afterLine", "insertSection", "writePath", "newId", "tidy", "yamlText", "sectionPair", "cutMapEntry", "addMapEntry", "readLists"];
  const all = [edits, listEdits, advantageEdits, sections].flatMap((m) => Object.entries(m).filter(([, v]) => typeof v === "function").map(([k]) => k));
  expect([...new Set(FILE_EDITS.map((e) => e.fn))].sort()).toEqual(all.filter((k) => !helpers.includes(k)).sort());
});

describe.each(SAMPLES)("$name", ({ name, text }) => {
  it.each([
    ["as written", text],
    ["with Windows line endings and a byte-order mark", windows(text)],
  ])("each edit changes its own part and nothing else, %s", (_, start) => {
    const wrong: string[] = [];
    const refused: string[] = [];
    for (const e of FILE_EDITS) {
      const after = attempt(e, start);
      if (after === null) refused.push(e.fn);
      else wrong.push(...damage(start, after, e));
    }
    expect(wrong).toEqual([]);
    if (name === "kitchen-sink") expect(refused).toEqual([]);
  });

  it("8 edits in a random order, each step the same", { timeout: slow(30_000) }, async () => {
    await fc.assert(
      fc.property(fc.shuffledSubarray([...FILE_EDITS], { minLength: 8, maxLength: 8 }), (chosen) => {
        let now = text;
        for (const e of chosen) {
          const after = attempt(e, now);
          if (after === null) continue;
          expect(damage(now, after, e)).toEqual([]);
          now = after;
        }
      }),
      settings(4),
    );
  });
});
