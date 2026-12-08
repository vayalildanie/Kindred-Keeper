import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Receipt } from "@/components/neon/receipt";
import { parseCommand } from "@/lib/rules/command";
import { lastRollFrom, nextNo, toEntry, toReceipt, waitingSurge } from "@/lib/rules/receipt-entry";
import { runCommand, type LogEntry } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";
import type { SavedReceipt } from "@/lib/sheet/receipts";

const TEXT = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");
const sheet = (() => {
  const r = readSheet(TEXT);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
})();
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const NOW = new Date(2026, 11, 7, 21, 15);
const fresh = (input: string, dice: number[], surge = 0) =>
  runCommand(parseCommand(input, sheet)!, input, { text: TEXT, sheet, lastRoll: null, rng: seq(...dice), surge }).entry;
const strip = (e: Partial<LogEntry> & { time?: number }) => {
  const copy = { ...e };
  delete copy.id;
  delete copy.time;
  return copy;
};
const r = (no: number, kind: string, extra: Partial<SavedReceipt> = {}): SavedReceipt => ({ no, time: "2026-12-07T21:00", kind, input: kind, result: kind, ...extra });
const ROLL = { dice: [{ value: 7, hunger: false }], difficulty: 0, rerolled: false };

describe("saved receipts on screen", () => {
  it("a saved roll gives back the same entry as the fresh one, and the time", () => {
    const e = fresh("dex + stealth diff 2", [7, 3, 9, 1, 6], 2);
    const saved = toReceipt(e, "roll", 14, NOW, {});
    expect(saved.time).toBe("2026-12-07T21:15");
    const back = toEntry(saved);
    expect(back.id).toBe(14);
    expect(back.time).toBe(NOW.getTime());
    expect(strip(back)).toEqual(strip(e));
  });

  it("a saved Rouse check and Blood Surge give back the same entry", () => {
    for (const [input, kind] of [["rouse", "rouse"], ["bloodsurge", "bloodsurge"]] as const) {
      const e = fresh(input, [3]);
      expect(strip(toEntry(toReceipt(e, kind, 1, NOW, { hunger: [1, 2] })))).toEqual(strip(e));
    }
  });

  it("a saved roll draws the same receipt", () => {
    const e = fresh("dex + stealth diff 2", [10, 10, 6, 2, 1]);
    const a = render(<Receipt e={{ ...e, id: 3, time: NOW.getTime() }} />).container.textContent;
    const b = render(<Receipt e={toEntry(toReceipt(e, "roll", 3, NOW, {}))} />).container.textContent;
    expect(b).toBe(a);
  });
});

describe("what waits in the receipts", () => {
  it("lastRollFrom: the newest roll, skipping taps, edits and Rouse checks; a Remorse check leaves none", () => {
    expect(lastRollFrom([r(1, "roll", { roll: ROLL }), r(2, "tap"), r(3, "edit"), r(4, "rouse")])).toEqual(ROLL);
    expect(lastRollFrom([r(1, "roll", { roll: ROLL }), r(2, "remorse", { roll: ROLL })])).toBeNull();
    expect(lastRollFrom([])).toBeNull();
  });

  it("waitingSurge: a Blood Surge waits until a roll uses it", () => {
    expect(waitingSurge([r(1, "bloodsurge", { surge: 2 })])).toBe(2);
    expect(waitingSurge([r(1, "bloodsurge", { surge: 2 }), r(2, "tap"), r(3, "willpower", { roll: ROLL })])).toBe(2);
    expect(waitingSurge([r(1, "bloodsurge", { surge: 2 }), r(2, "roll", { roll: ROLL })])).toBe(0);
    expect(waitingSurge([])).toBe(0);
  });

  it("nextNo continues from the newest", () => {
    expect(nextNo([r(14, "roll")])).toBe(15);
    expect(nextNo([])).toBe(1);
  });
});
