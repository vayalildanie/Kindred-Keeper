"use client";

import { useState } from "react";
import { editErrorMessage, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { parseCommand, type Command } from "@/lib/rules/command";
import { lastRollFrom, lastRollReceipt, nextNo, toEntry, toReceipt, waitingSurge } from "@/lib/rules/receipt-entry";
import { runCommand, type LogEntry, type RunResult } from "@/lib/rules/run-command";
import { diffSheets, redoReceipt, undoLast } from "@/lib/sheet/changes";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, type SavedReceipt } from "@/lib/sheet/receipts";
import type { Sheet } from "@/lib/sheet/types";

export interface TimedEntry extends LogEntry {
  time: number;
}

export interface RollLog {
  /** Newest first, at most 60: the character's saved receipts, plus help and refusals shown for this visit only. */
  entries: TimedEntry[];
  /** Typed commands, oldest first, for ArrowUp/ArrowDown. */
  history: string[];
  run(input: string): TimedEntry | null;
  /** Blood Surge dice waiting for the active character's next roll (0: none). */
  surge: number;
  /** What the last `undo` or `redo` did ("Undid (4)", "Redid bs · Blood Surge +2 waits again"); cleared by the next command. */
  notice: string | null;
}

/** Commands `reroll` can run again. */
const ROLLS: ReadonlySet<string> = new Set(["roll", "rouse", "willpower", "bloodsurge", "mend", "remorse"]);
const NOT_SAVED = "Not saved: storage is full or blocked";
const REFUSED = "That change would leave a file that doesn't open, so nothing changed";
export const UNLOCKED = "Unlocked for editing. Lock to roll.";

/** A receipt shown for this visit only (help, refusals): placed after the saved receipt numbered `after`. */
interface Shown {
  entry: TimedEntry;
  storageKey: string | null;
  after: number;
}

interface RedoState {
  expectedTopNo: number;
  expectedTopSnap: string;
  stack: SavedReceipt[];
}

type Show = (a: ActiveSheet, e: RunResult["entry"]) => TimedEntry;
type Save = (a: ActiveSheet, text: string) => boolean;
type SetRedo = (key: string | null, value: RedoState | null) => void;

const topNoOf = (list: readonly SavedReceipt[]) => (list.length ? list[list.length - 1].no : 0);
const topSnapOf = (list: readonly SavedReceipt[]) => (list.length ? JSON.stringify(list[list.length - 1]) : "");

const sheetOf = (text: string, fallback: Sheet) => {
  const r = readSheet(text);
  return r.ok ? r.sheet : fallback;
};

/**
 * The receipts (1.05): a command that runs writes its receipt into the character's file, in the same text as its
 * change, so they outlast a reload, an export and an import. `undo` and `reroll` work from the file. Commands run
 * only while locked.
 */
export function useRollLog(active: ActiveSheet | null): RollLog {
  const [shown, setShown] = useState<Shown[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  /** Per character, the newest receipt number `clear` hid; a reload shows them all again. */
  const [cleared, setCleared] = useState<ReadonlyMap<string | null, number>>(new Map());
  /** Per character, undone receipts available to `redo` while the top saved receipt stays unchanged. */
  const [redoStacks, setRedoStacks] = useState<ReadonlyMap<string | null, RedoState>>(new Map());
  /** Ids for shown-only receipts count down from -1, so they never meet a saved receipt's number. */
  const [nextShownId, setNextShownId] = useState(-1);

  const saved = active?.sheet.receipts ?? [];
  const hiddenUpTo = active ? (cleared.get(active.storageKey) ?? 0) : 0;
  const entries: TimedEntry[] =
    active === null
      ? []
      : [
          ...saved.filter((r) => r.no > hiddenUpTo).map((r) => ({ at: r.no, order: 0, e: toEntry(r) })),
          ...shown.filter((s) => s.storageKey === active.storageKey).map((s) => ({ at: s.after, order: -s.entry.id, e: s.entry })),
        ]
          .sort((x, y) => y.at - x.at || y.order - x.order)
          .map((x) => x.e)
          .slice(0, 60);

  /** Runs a typed line. Parts split by ";" run left to right, each from the text the part before left. */
  function run(raw: string): TimedEntry | null {
    const line = raw.trim();
    if (!line || active === null) return null;
    setHistory((h) => [...h.slice(-49), line]);
    setNotice(null);
    let idSeq = nextShownId;
    const show: Show = (a, entry) => {
      const e = { ...entry, id: idSeq--, time: Date.now() };
      // After the newest receipt either the line started with or this part sees (a reroll's undo hides one).
      const newest = (l: readonly SavedReceipt[]) => (l.length ? l[l.length - 1].no : 0);
      const after = Math.max(newest(a.sheet.receipts), newest(active.sheet.receipts));
      setShown((s) => [...s, { entry: e, storageKey: a.storageKey, after }].slice(-60));
      return e;
    };
    /** Saves `text` for `a`; false when refused. The notice says so when storage held it unsaved. */
    const save: Save = (a, text) => {
      const outcome = a.actions.applyText(text);
      if (outcome === "unsaved") setNotice(NOT_SAVED);
      return outcome !== "refused";
    };
    const nextRedo = new Map(redoStacks);
    let redoDirty = false;
    const setRedo: SetRedo = (key, value) => {
      if (value === null || value.stack.length === 0) {
        if (nextRedo.delete(key)) redoDirty = true;
      } else {
        nextRedo.set(key, value);
        redoDirty = true;
      }
    };
    let last: TimedEntry | null = null;
    if (!active.locked) {
      last = show(active, { input: line, kind: "error", text: UNLOCKED });
    } else {
      let a: ActiveSheet = active;
      for (const part of line.split(";").map((p) => p.trim()).filter(Boolean)) {
        const out = runOne(part, a, show, save, nextRedo, setRedo);
        if (out.entry) last = out.entry;
        if (out.text !== a.text) a = { ...a, text: out.text, sheet: sheetOf(out.text, a.sheet) };
      }
    }
    if (redoDirty) setRedoStacks(nextRedo);
    setNextShownId(idSeq);
    return last;
  }

  /** One command against `a`; returns its receipt (null for nothing to show) and the text after it. */
  function runOne(
    input: string,
    a: ActiveSheet,
    show: Show,
    save: Save,
    nextRedo: ReadonlyMap<string | null, RedoState>,
    setRedo: SetRedo,
  ): { entry: TimedEntry | null; text: string } {
    const fail = (text: string) => ({ entry: show(a, { input, kind: "error", text }), text: a.text });
    const cmd = parseCommand(input, a.sheet);
    if (cmd === null) return { entry: null, text: a.text };

    if (cmd.kind === "undo") {
      const u = undoLast(a.text);
      if (!u.ok) return fail(u.message);
      if (!save(a, u.text)) return fail(REFUSED);
      const prev = nextRedo.get(a.storageKey);
      const validPrev =
        prev !== undefined &&
        prev.expectedTopNo === topNoOf(a.sheet.receipts) &&
        prev.expectedTopSnap === topSnapOf(a.sheet.receipts);
      const afterReceipts = sheetOf(u.text, a.sheet).receipts;
      setRedo(a.storageKey, {
        expectedTopNo: topNoOf(afterReceipts),
        expectedTopSnap: topSnapOf(afterReceipts),
        stack: [...(validPrev ? prev.stack : []), u.undone],
      });
      const before = waitingSurge(a.sheet.receipts);
      const after = waitingSurge(afterReceipts);
      const waitsAgain = after > 0 && before === 0 ? ` · Blood Surge +${after} waits again` : "";
      setNotice(`Undid ${u.undone.kind === "tap" ? "tap: " : ""}${u.undone.input}${waitsAgain}`);
      return { entry: null, text: u.text };
    }

    if (cmd.kind === "redo") {
      const entry = nextRedo.get(a.storageKey);
      if (
        !entry ||
        entry.stack.length === 0 ||
        topNoOf(a.sheet.receipts) !== entry.expectedTopNo ||
        topSnapOf(a.sheet.receipts) !== entry.expectedTopSnap
      ) {
        setRedo(a.storageKey, null);
        return fail("Nothing to redo");
      }
      const target = entry.stack[entry.stack.length - 1];
      const r = redoReceipt(a.text, target);
      if (!r.ok) {
        setRedo(a.storageKey, null);
        return fail(r.message);
      }
      if (!save(a, r.text)) return fail(REFUSED);
      const afterReceipts = sheetOf(r.text, a.sheet).receipts;
      const rest = entry.stack.slice(0, -1);
      setRedo(
        a.storageKey,
        rest.length > 0
          ? {
              expectedTopNo: topNoOf(afterReceipts),
              expectedTopSnap: topSnapOf(afterReceipts),
              stack: rest,
            }
          : null,
      );
      setCleared((m) => ((m.get(a.storageKey) ?? 0) >= target.no ? new Map(m).set(a.storageKey, target.no - 1) : m));
      const before = waitingSurge(a.sheet.receipts);
      const after = waitingSurge(afterReceipts);
      const waitsAgain = after > 0 && before === 0 ? ` · Blood Surge +${after} waits again` : "";
      setNotice(`Redid ${target.kind === "tap" ? "tap: " : ""}${target.input}${waitsAgain}`);
      return { entry: toEntry(r.redone), text: r.text };
    }

    if (cmd.kind === "reroll") {
      const list = a.sheet.receipts;
      const top = list[list.length - 1];
      if (!top) return fail("Nothing to reroll yet");
      if (top.kind === "tap") return fail(`Nothing to reroll: the last change was a tap (${top.input}). Use undo to take it back`);
      if (!ROLLS.has(top.kind)) return fail(`Nothing to reroll: the last command was "${top.input}". Use undo to take it back`);
      const u = undoLast(a.text);
      if (!u.ok) return fail(u.message);
      const start = sheetOf(u.text, a.sheet);
      const again = parseCommand(top.input, start);
      if (again === null) return fail("Nothing to reroll yet");
      return record(top.input, again, { ...a, text: u.text, sheet: start }, show, save, setRedo, "Reroll. ");
    }

    return record(input, cmd, a, show, save, setRedo, "");
  }

  /** Runs `cmd` from `a` and saves the result with its receipt; help, clear and refusals are only shown. */
  function record(
    input: string,
    cmd: Command,
    a: ActiveSheet,
    show: Show,
    save: Save,
    setRedo: SetRedo,
    prefix: string,
  ): { entry: TimedEntry | null; text: string } {
    const list: readonly SavedReceipt[] = a.sheet.receipts;
    let result: RunResult;
    try {
      result = runCommand(cmd, input, { text: a.text, sheet: a.sheet, lastRoll: lastRollFrom(list), surge: waitingSurge(list) });
    } catch (e) {
      result = { entry: { input, kind: "error", text: editErrorMessage(e) } };
    }
    if (result.clearLog) {
      setCleared((m) => new Map(m).set(a.storageKey, list.length ? list[list.length - 1].no : 0));
      setShown((s) => s.filter((x) => x.storageKey !== a.storageKey));
      return { entry: null, text: a.text };
    }
    if (result.entry.kind === "error" || result.entry.kind === "help") return { entry: show(a, result.entry), text: a.text };
    const after = result.text ?? a.text;
    const rerollOf = cmd.kind === "willpower" ? lastRollReceipt(list)?.no : undefined;
    const entry = { ...result.entry, text: prefix + result.entry.text, ...(rerollOf !== undefined ? { rerollOf } : {}) };
    const receipt = toReceipt(entry, cmd.kind, nextNo(list), new Date(), diffSheets(a.sheet, sheetOf(after, a.sheet)));
    const final = writeReceipts(after, [...list, receipt]);
    if (!save(a, final)) return { entry: show(a, { input, kind: "error", text: REFUSED }), text: a.text };
    setRedo(a.storageKey, null);
    return { entry: toEntry(receipt), text: final };
  }

  return { entries, history, run, surge: waitingSurge(saved), notice };
}
