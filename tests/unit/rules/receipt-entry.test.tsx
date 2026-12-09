import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Receipt } from "@/components/neon/receipt";
import { parseCommand } from "@/lib/rules/command";
import { lastRollFrom, nextNo, toEntry, toReceipt, waitingSurge } from "@/lib/rules/receipt-entry";
import { runCommand, type LogEntry } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, type SavedReceipt } from "@/lib/sheet/receipts";

const TEXT = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");
function sheetOf(text: string) {
  const res = readSheet(text);
  if (!res.ok) throw new Error(res.error.message);
  return res.sheet;
}
const sheet = sheetOf(TEXT);
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const NOW = new Date(2026, 11, 7, 21, 15);
const runFull = (input: string, dice: number[], surge = 0, text = TEXT) => {
  const sh = text === TEXT ? sheet : sheetOf(text);
  return runCommand(parseCommand(input, sh)!, input, { text, sheet: sh, lastRoll: null, rng: seq(...dice), surge });
};
const fresh = (input: string, dice: number[], surge = 0) => runFull(input, dice, surge).entry;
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
    const e = fresh("(dex, stealth) diff 2", [7, 3, 9, 1, 6], 2);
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
    const e = fresh("(dex, stealth) diff 2", [10, 10, 6, 2, 1]);
    const a = render(<Receipt e={{ ...e, id: 3, time: NOW.getTime() }} />);
    expect(a.container.querySelector(".rc-bs")).toBeNull();
    const b = render(<Receipt e={toEntry(toReceipt(e, "roll", 3, NOW, {}))} />);
    expect(b.container.textContent).toBe(a.container.textContent);
  });

  it("combined inline Blood Surge roll + rouse receipt round-trips through YAML and renders the Blood Surge Rouse die tile", () => {
    const res = runFull("(dex, stealth) bs + diff 2", [3, 9, 8, 7, 6, 5, 4, 2]);
    expect(res.entry.rouse).toEqual({ dice: [3], hungerBefore: 2, hungerAfter: 3 });

    const saved = toReceipt(res.entry, "roll", 5, NOW, { hunger: [2, 3] });
    const yamlWithReceipt = writeReceipts(res.text!, [saved]);
    const reloaded = sheetOf(yamlWithReceipt);

    expect(reloaded.tracking.hunger).toBe(3);
    expect(reloaded.receipts).toHaveLength(1);
    expect(reloaded.receipts[0]).toMatchObject({
      no: 5,
      kind: "roll",
      changes: { hunger: [2, 3] },
      rouse: { dice: [3], hungerBefore: 2, hungerAfter: 3 },
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"],
    });
    expect(reloaded.receipts[0].roll?.dice).toEqual(res.entry.roll?.dice);
    expect(waitingSurge(reloaded.receipts)).toBe(0);
    expect(lastRollFrom(reloaded.receipts)).toEqual(res.entry.roll);

    const back = toEntry(reloaded.receipts[0]);
    expect(strip(back)).toEqual(strip(res.entry));

    const view = render(<Receipt e={back} />);
    const bsStrip = view.container.querySelector(".rc-bs");
    expect(bsStrip).not.toBeNull();
    expect(bsStrip!.textContent).toContain("Blood Surge Rouse");
    expect(bsStrip!.textContent).toMatch(/Hunger\s+2\s*→\s*3/);

    const bsTile = view.getByLabelText("Blood Surge Rouse die: 3");
    expect(bsTile.classList.contains("t")).toBe(true);
    expect(bsTile.classList.contains("r")).toBe(true);
    expect(bsTile.classList.contains("h")).toBe(true);
    expect(bsTile.getAttribute("data-face")).toBe("blank");

    const poolGroup = view.getByRole("img", { name: /^Normal dice:/ });
    expect(poolGroup.querySelectorAll(".t")).toHaveLength(7);
  });

  it("renders holding and frenzy-risk Blood Surge Rouse tiles on combined roll receipts", () => {
    const held = runFull("(dex, stealth) bs", [8, 9, 8, 7, 6, 5, 4, 2]).entry;
    const heldView = render(<Receipt e={{ ...held, id: 6, time: NOW.getTime() }} />);
    const heldTile = heldView.getByLabelText("Blood Surge Rouse die: 8");
    expect(heldTile.classList.contains("ok")).toBe(true);
    expect(heldTile.getAttribute("data-face")).toBe("success");
    expect(heldView.container.querySelector(".rc-bs")?.textContent).toMatch(/Hunger holds at\s+2/);

    const at5 = TEXT.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5");
    const frenzy = runFull("(dex, stealth) bs", [2, 9, 8, 7, 6, 5, 4, 2], 0, at5).entry;
    const frenzyView = render(<Receipt e={{ ...frenzy, id: 7, time: NOW.getTime() }} />);
    expect(frenzyView.getByLabelText("Blood Surge Rouse die: 2").classList.contains("h")).toBe(true);
    expect(frenzyView.container.querySelector(".rc-bs")?.textContent).toMatch(/frenzy risk/i);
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
