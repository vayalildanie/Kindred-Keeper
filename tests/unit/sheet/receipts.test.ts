import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSheet } from "@/lib/sheet/read";
import { closeOpenReceipts, RECEIPT_LIMIT, writeReceipts, withoutReceipts, type SavedReceipt } from "@/lib/sheet/receipts";

const BASE = readFileSync(join(process.cwd(), "tests/e2e/fixtures/marguerite.yaml"), "utf8").replace(/\r\n/g, "\n");

export const ROLL: SavedReceipt = {
  no: 14,
  time: "2026-12-07T21:15",
  kind: "roll",
  input: "(dex + stealth) diff 2",
  result: "Success: 3 successes vs 2",
  roll: { dice: [{ value: 7, hunger: false }, { value: 3, hunger: false, surge: true }, { value: 10, hunger: true }], difficulty: 2, rerolled: false },
  parts: ["Dexterity 3", "Stealth 2"],
};
export const ROUSE: SavedReceipt = {
  no: 15,
  time: "2026-12-07T21:16",
  kind: "rouse",
  input: "rouse",
  result: "Rouse 4: fail. Hunger 2 → 3",
  changes: { hunger: [2, 3] },
  rouse: { dice: [4], hungerBefore: 2, hungerAfter: 3 },
};
export const SPEND: SavedReceipt = {
  no: 16,
  time: "2026-12-07T21:40",
  kind: "spend",
  input: "spending session",
  result: "Dominate 2 → 3 (15 XP). 15 spent",
  changes: { "disciplines.dominate.dots": [2, 3], "experience.spent": [15, 30], clan: ["Brujah", "Toreador \"the bold\": yes"] },
};

const receiptsOf = (text: string) => {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r;
};

describe("the receipts: section", () => {
  it("a file without one reads as no receipts", () => expect(receiptsOf(BASE).sheet.receipts).toEqual([]));

  it("round-trips receipts through the file, with no warnings", () => {
    const r = receiptsOf(writeReceipts(BASE, [ROLL, ROUSE, { ...SPEND, open: true }]));
    expect(r.sheet.receipts).toEqual([ROLL, ROUSE, { ...SPEND, open: true }]);
    expect(r.warnings.filter((w) => w.code === "bad-receipt")).toEqual([]);
  });

  it("keeps everything outside receipts byte for byte", () => {
    const once = writeReceipts(BASE, [ROLL]);
    expect(once.startsWith(BASE)).toBe(true);
    expect(writeReceipts(once, [ROLL, ROUSE]).startsWith(BASE)).toBe(true);
  });

  it(`keeps ${RECEIPT_LIMIT} at most, dropping the oldest`, () => {
    const many = Array.from({ length: 31 }, (_, i) => ({ ...ROLL, no: i + 1 }));
    expect(receiptsOf(writeReceipts(BASE, many)).sheet.receipts.map((x) => x.no)).toEqual(many.slice(1).map((x) => x.no));
  });

  it("keeps a BOM and CRLF, and writes the section with CRLF (Review Focus 1)", () => {
    const crlf = "﻿" + BASE.replace(/\n/g, "\r\n");
    const out = writeReceipts(crlf, [ROLL, ROUSE]);
    expect(out.startsWith(crlf)).toBe(true);
    expect(out.slice(crlf.length)).not.toMatch(/[^\r]\n/);
    expect(receiptsOf(out).sheet.receipts).toEqual([ROLL, ROUSE]);
  });

  it("replaces only the receipts pair when text follows it (Review Focus 2)", () => {
    const moved = writeReceipts(BASE, [ROLL]).replace(/^receipts:/m, "# my own note\nreceipts:") + "# a closing note\n";
    const out = writeReceipts(moved, [ROLL, ROUSE]);
    expect(out).toMatch(/# my own note\r?\nreceipts:/);
    expect(out).toMatch(/# a closing note\r?\n$/);
    expect(receiptsOf(out).sheet.receipts).toEqual([ROLL, ROUSE]);
  });

  it("replaces a receipts section that isn't last", () => {
    const middle = BASE.replace(/^tracking:/m, "receipts: []\n\ntracking:");
    const out = writeReceipts(middle, [ROLL]);
    expect(receiptsOf(out).sheet.receipts).toEqual([ROLL]);
    expect(out.slice(out.indexOf("tracking:"))).toBe(BASE.slice(BASE.indexOf("tracking:")));
  });

  it("an empty list removes the section", () => expect(writeReceipts(writeReceipts(BASE, [ROLL]), [])).toBe(BASE));

  it("drops a broken receipt with a warning naming its line, and opens the rest", () => {
    const text = writeReceipts(BASE, [ROLL, ROUSE]).replace("kind: \"rouse\"", "kind: [rouse]");
    const r = receiptsOf(text);
    expect(r.sheet.receipts).toEqual([ROLL]);
    const bad = r.warnings.filter((w) => w.code === "bad-receipt");
    expect(bad).toHaveLength(1);
    expect(bad[0].line).toBe(text.split("\n").findIndex((l) => l.includes("no: 15")) + 1);
  });

  it("a receipts section that isn't a list is a warning, and the file opens", () => {
    const r = receiptsOf(`${BASE}\nreceipts: hello\n`);
    expect(r.sheet.receipts).toEqual([]);
    expect(r.warnings.some((w) => w.code === "bad-receipt")).toBe(true);
  });

  it("closeOpenReceipts drops open; withoutReceipts drops the section", () => {
    const open = writeReceipts(BASE, [ROLL, { ...SPEND, open: true }]);
    expect(receiptsOf(closeOpenReceipts(open)).sheet.receipts).toEqual([ROLL, SPEND]);
    expect(closeOpenReceipts(BASE)).toBe(BASE);
    expect(withoutReceipts(open)).toBe(BASE);
  });
});

describe("receipts with power lists (1.05 part B)", () => {
  const lists: SavedReceipt = {
    no: 1, time: "2026-12-07T21:00", kind: "spend", input: "spending session", result: "Spent 10",
    changes: {
      "disciplines.dominate.dots": [1, 2],
      "disciplines.dominate.powers": [
        [{ name: "Cloud Memory", level: 1 }],
        [{ name: "Cloud Memory", level: 1 }, { name: "Mesmerize", level: 2, note: "ST's \"yes\"" }],
      ],
    },
  };

  it("writes a powers list change in block style and reads it back", () => {
    const out = writeReceipts(BASE, [lists]);
    expect(out).toContain(
      [
        "    changes:",
        '      "disciplines.dominate.dots": [1, 2]',
        '      "disciplines.dominate.powers":',
        '        - [{ name: "Cloud Memory", level: 1 }]',
        '        - [{ name: "Cloud Memory", level: 1 }, { name: "Mesmerize", level: 2, note: "ST\'s \\"yes\\"" }]',
      ].join("\n"),
    );
    expect(receiptsOf(out).sheet.receipts).toEqual([lists]);
    expect(receiptsOf(out).warnings.filter((w) => w.code === "bad-receipt")).toEqual([]);
  });

  it("a receipt with only numbers keeps the one-line form", () => {
    const out = writeReceipts(BASE, [{ ...lists, changes: { hunger: [1, 2] } }]);
    expect(out).toContain('    changes: { "hunger": [1, 2] }');
  });

  it("an empty list reads back as an empty list", () => {
    const r = { ...lists, changes: { "disciplines.dominate.powers": [[], [{ name: "Compel", level: 1 }]] as [never[], { name: string; level: number }[]] } };
    expect(receiptsOf(writeReceipts(BASE, [r])).sheet.receipts).toEqual([r]);
  });

  it("round-trips story.<field> string changes with escaped punctuation", () => {
    const r: SavedReceipt = {
      ...lists,
      changes: {
        "story.sire": ["=Celeste Duval", "=Dr. Vale: #2"],
        "story.merits": ["=merits:\n  Beautiful: 2\n", "=merits:\n"],
      },
    };
    expect(receiptsOf(writeReceipts(BASE, [r])).sheet.receipts).toEqual([r]);
  });
});
