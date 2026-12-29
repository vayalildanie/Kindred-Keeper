// @vitest-environment node
import { describe, expect, it } from "vitest";
import { applyDamage } from "@/lib/rules/run-command";
import { diffSheets, redoReceipt, undoLast } from "@/lib/sheet/changes";
import { setTrack } from "@/lib/sheet/edit";
import { writeReceipts } from "@/lib/sheet/receipts";
import { openSheet, small } from "../../support/samples";
import { damaged } from "../../support/v5-track";

const pairs = Array.from({ length: 6 }, (_, s) => Array.from({ length: 6 - s }, (_, a) => [s, a] as const)).flat();

describe.each(["health", "willpower"] as const)("%s: every damage, undone and redone", (track) => {
  it.each(["superficial", "aggravated"] as const)("%s, 1 to 7 points on every starting damage", (type) => {
    expect(pairs).toHaveLength(21);
    const wrong: string[] = [];
    for (const [superficial, aggravated] of pairs) {
      const before = small(`${track}: { max: 5, superficial: ${superficial}, aggravated: ${aggravated} }`);
      const start = openSheet(before);
      for (let amount = 1; amount <= 7; amount++) {
        const name = `${superficial}/${aggravated} + ${amount}`;
        const counts = applyDamage(start.tracking[track], type, amount);
        if (JSON.stringify(counts) !== JSON.stringify(damaged(5, superficial, aggravated, type, amount))) wrong.push(`${name}: damage`);
        const after = setTrack(before, track, counts);
        const text = writeReceipts(after, [{ no: 1, time: "2026-12-28T21:00", kind: "damage", input: "dmg", result: "dmg", changes: diffSheets(start, openSheet(after)) }]);
        const undone = undoLast(text);
        if (!undone.ok) {
          wrong.push(`${name}: ${undone.message}`);
          continue;
        }
        if (JSON.stringify(openSheet(undone.text)) !== JSON.stringify(start)) wrong.push(`${name}: undo`);
        const redone = redoReceipt(undone.text, undone.undone);
        if (!redone.ok || redone.text !== text) wrong.push(`${name}: redo`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
