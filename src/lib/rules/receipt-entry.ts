/**
 * Saved receipts (`receipts:` in the character file) and the log entries the screen draws, both ways; and what the
 * receipts leave waiting: the roll `willpower` would use, a Blood Surge for the next roll, the next receipt number.
 */
import type { Changes, SavedReceipt } from "@/lib/sheet/receipts";
import { summarizeRoll, type Roll } from "./dice";
import type { LogEntry } from "./run-command";

const pad = (n: number) => String(n).padStart(2, "0");
/** A receipt's time: local "YYYY-MM-DDTHH:MM". */
export const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** A local "YYYY-MM-DDTHH:MM" back to milliseconds (0 when it can't be read). */
function timeOf(s: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : 0;
}

/** A command's entry as a receipt to save; `kind` is the command's kind (or "tap", "edit", "spend"). */
export function toReceipt(entry: Omit<LogEntry, "id">, kind: string, no: number, time: Date, changes: Changes): SavedReceipt {
  const r: SavedReceipt = { no, time: stamp(time), kind, input: entry.input, result: entry.text };
  if (Object.keys(changes).length > 0) r.changes = changes;
  if (entry.roll) r.roll = { dice: entry.roll.dice.map((d) => ({ ...d })), difficulty: entry.roll.difficulty, rerolled: entry.roll.rerolled };
  if (entry.parts) r.parts = [...entry.parts];
  if (entry.rouse) r.rouse = { ...entry.rouse, dice: [...entry.rouse.dice] };
  if (entry.surge !== undefined) r.surge = entry.surge;
  if (entry.rerollOf !== undefined) r.rerollOf = entry.rerollOf;
  return r;
}

/** The entry the screen draws for a saved receipt; its id is the receipt's number. */
export function toEntry(r: SavedReceipt): LogEntry & { time: number } {
  const e: LogEntry & { time: number } = { id: r.no, time: timeOf(r.time), input: r.input, kind: r.roll ? "roll" : r.rouse ? "rouse" : "set", text: r.result };
  if (r.roll) {
    const roll: Roll = { dice: r.roll.dice.map((d) => ({ ...d })), difficulty: r.roll.difficulty, rerolled: r.roll.rerolled };
    e.roll = roll;
    e.summary = summarizeRoll(roll);
  }
  if (r.parts) e.parts = [...r.parts];
  if (r.rouse) e.rouse = { ...r.rouse, dice: [...r.rouse.dice] };
  if (r.surge !== undefined) e.surge = r.surge;
  if (r.rerollOf !== undefined) e.rerollOf = r.rerollOf;
  return e;
}

/** The newest receipt whose roll `willpower` would use, or null (none, or a Remorse check came last). */
export function lastRollReceipt(receipts: readonly SavedReceipt[]): SavedReceipt | null {
  for (let i = receipts.length - 1; i >= 0; i--) {
    const r = receipts[i];
    if (r.kind === "remorse") return null;
    if (r.roll) return r;
  }
  return null;
}

export function lastRollFrom(receipts: readonly SavedReceipt[]): Roll | null {
  const r = lastRollReceipt(receipts);
  return r?.roll ? { dice: r.roll.dice.map((d) => ({ ...d })), difficulty: r.roll.difficulty, rerolled: r.roll.rerolled } : null;
}

/** Blood Surge dice waiting: the newest roll or Blood Surge decides (a roll uses them up). */
export function waitingSurge(receipts: readonly SavedReceipt[]): number {
  for (let i = receipts.length - 1; i >= 0; i--) {
    const r = receipts[i];
    if (r.kind === "roll") return 0;
    if (r.kind === "bloodsurge") return r.surge ?? 0;
  }
  return 0;
}

export function nextNo(receipts: readonly SavedReceipt[]): number {
  return receipts.length > 0 ? receipts[receipts.length - 1].no + 1 : 1;
}
