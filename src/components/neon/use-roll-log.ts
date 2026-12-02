"use client";

import { useRef, useState } from "react";
import { editErrorMessage, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { parseCommand, type Command } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { runCommand, type LogEntry, type RunResult } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";
import { pop, push, top, type Step } from "./undo-stack";

export interface TimedEntry extends LogEntry {
  time: number;
}

export interface RollLog {
  /** Newest first, at most 60. */
  entries: TimedEntry[];
  /** Typed commands, oldest first, for ArrowUp/ArrowDown. */
  history: string[];
  run(input: string): TimedEntry | null;
  /** Blood Surge dice waiting for the active character's next roll (0: none). */
  surge: number;
  /** What the last `undo` took back ("Undid 4", "Undid tap: Hunger 3"); cleared by the next command. */
  notice: string | null;
}

/** Commands `reroll` can run again. */
const ROLLS: ReadonlySet<Step["kind"]> = new Set(["roll", "rouse", "willpower", "bloodsurge", "mend", "remorse"]);
/** Build values: these commands need editing unlocked (More → Lock editing). */
const BUILD: ReadonlySet<Command["kind"]> = new Set(["xp"]);
const NOT_SAVED = " · Not saved: storage is full or blocked";
const NO_SURGES: ReadonlyMap<string | null, number> = new Map();
const REFUSED = "That change would leave a file that doesn't open, so nothing changed";

/** The receipts for this visit (kept in memory only; a reload starts a fresh list). */
export function useRollLog(active: ActiveSheet | null): RollLog {
  const [entries, setEntries] = useState<TimedEntry[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  /** The last dice roll and whose it was, so `willpower` never spends another character's Willpower. */
  const lastRoll = useRef<{ roll: Roll; storageKey: string | null } | null>(null);
  const nextId = useRef(1);
  const steps = useRef<Step[]>([]);
  /** Blood Surge dice waiting, per character. The ref is read by commands; the state copy is read by render. */
  const surges = useRef<ReadonlyMap<string | null, number>>(NO_SURGES);
  const [surgeView, setSurgeView] = useState<ReadonlyMap<string | null, number>>(NO_SURGES);
  const [notice, setNotice] = useState<string | null>(null);
  /** The newest tap already taken into the undo history. */
  const tapSeen = useRef(0);
  /** The receipt each dice roll first appeared on, so a Willpower re-roll can name it (even after undos). */
  const rollIds = useRef(new WeakMap<Roll, number>());

  function receipt(entry: RunResult["entry"]): TimedEntry {
    const id = nextId.current;
    nextId.current = id + 1;
    return { ...entry, id, time: Date.now() };
  }

  /** Taps on the sheet since the last command become undo steps, oldest first, so undo takes them back one by one. */
  function takeTaps(a: ActiveSheet) {
    for (const t of a.taps) {
      if (t.seq <= tapSeen.current) continue;
      tapSeen.current = t.seq;
      steps.current = push(steps.current, {
        input: t.label,
        entryId: 0,
        storageKey: a.storageKey,
        before: t.before,
        after: t.after,
        lastRollBefore: rollFor(a),
        surgeBefore: surgeFor(a),
        kind: "tap",
      });
    }
  }

  /** A roll's receipt: a Willpower re-roll names the roll it re-rolled; any other roll is remembered by its receipt. */
  function rollReceipt(entry: RunResult["entry"], kind: Command["kind"], rolledFrom: Roll | null): TimedEntry {
    const rerollOf = kind === "willpower" && rolledFrom ? rollIds.current.get(rolledFrom) : undefined;
    const e = receipt(rerollOf !== undefined ? { ...entry, rerollOf } : entry);
    if (kind !== "willpower" && e.roll) rollIds.current.set(e.roll, e.id);
    return e;
  }

  const rollFor = (a: ActiveSheet) => (lastRoll.current?.storageKey === a.storageKey ? lastRoll.current.roll : null);
  const setRoll = (roll: Roll | null, a: ActiveSheet) => {
    lastRoll.current = roll === null ? null : { roll, storageKey: a.storageKey };
  };
  const surgeFor = (a: ActiveSheet) => surges.current.get(a.storageKey) ?? 0;
  const setSurge = (a: ActiveSheet, n: number) => {
    if (surgeFor(a) === n) return;
    const next = new Map(surges.current);
    if (n > 0) next.set(a.storageKey, n);
    else next.delete(a.storageKey);
    surges.current = next;
    setSurgeView(next);
  };
  /** What waits after a command: a roll uses the surge up, a Blood Surge leaves its dice, anything else changes nothing. */
  const surgeAfter = (kind: Command["kind"], result: RunResult, before: number) =>
    result.entry.kind === "error" ? before : kind === "roll" ? 0 : kind === "bloodsurge" ? (result.entry.surge ?? before) : before;

  function exec(input: string, cmd: Command, text: string, a: ActiveSheet): { result: RunResult; text: string } {
    if (a.locked && BUILD.has(cmd.kind)) {
      return { result: { entry: { input, kind: "error", text: "Unlock editing (More) to change experience" } }, text };
    }
    const r = readSheet(text);
    const sheet = r.ok ? r.sheet : a.sheet;
    let result: RunResult;
    try {
      result = runCommand(cmd, input, { text, sheet, lastRoll: rollFor(a), surge: surgeFor(a) });
    } catch (e) {
      result = { entry: { input, kind: "error", text: editErrorMessage(e) } };
    }
    return { result, text: result.text ?? text };
  }

  /** Writes a command's new text; the receipt's note when it couldn't be saved, or null when it was refused. */
  function applyText(a: ActiveSheet, text: string): string | null {
    if (text === a.text) return "";
    const outcome = a.actions.applyText(text);
    return outcome === "refused" ? null : outcome === "unsaved" ? NOT_SAVED : "";
  }

  /**
   * Runs a typed line. Parts split by ";" run left to right, like a terminal: each gets its own receipt and undo
   * step, a failing part doesn't stop the rest, and each part starts from the text the part before it left (the
   * saved state only catches up on the next render). History keeps the whole line once. Returns the last receipt.
   */
  function run(raw: string): TimedEntry | null {
    const line = raw.trim();
    if (!line || active === null) return null;
    setHistory((h) => [...h.slice(-49), line]);
    setNotice(null);
    let a: ActiveSheet = active;
    let last: TimedEntry | null = null;
    for (const part of line.split(";").map((p) => p.trim()).filter(Boolean)) {
      const out = runOne(part, a);
      if (out.entry) last = out.entry;
      if (out.text !== a.text) {
        const r = readSheet(out.text);
        a = { ...a, text: out.text, sheet: r.ok ? r.sheet : a.sheet };
      }
    }
    return last;
  }

  /** One command; returns its receipt (null for nothing to run) and the character's text after it. */
  function runOne(input: string, active: ActiveSheet): { entry: TimedEntry | null; text: string } {
    let after = active.text;
    const apply = (a: ActiveSheet, text: string): string | null => {
      const note = applyText(a, text);
      if (note !== null) after = text;
      return note;
    };
    const done = (entry: TimedEntry | null) => ({ entry, text: after });
    takeTaps(active);
    const cmd = parseCommand(input, active.sheet);
    if (cmd === null) return done(null);
    const show = (entry: TimedEntry, drop?: number) => {
      setEntries((list) => [entry, ...list.filter((e) => e.id !== drop)].slice(0, 60));
      return entry;
    };
    const fail = (text: string) => show(receipt({ input, kind: "error", text }));

    if (cmd.kind === "undo" || cmd.kind === "reroll") {
      const found = top(steps.current, active);
      if (!found.ok) {
        if (found.clear) steps.current = [];
        return done(fail(cmd.kind === "reroll" && found.message === "Nothing to undo" ? "Nothing to reroll yet" : found.message));
      }
      const { step } = found;
      if (cmd.kind === "reroll" && step.kind === "tap") {
        return done(fail(`Nothing to reroll: the last change was a tap (${step.input}). Use undo to take it back`));
      }
      if (cmd.kind === "reroll" && !ROLLS.has(step.kind)) return done(fail(`Nothing to reroll: the last command was "${step.input}". Use undo to take it back`));

      if (cmd.kind === "undo") {
        const note = apply(active, step.before);
        if (note === null) return done(fail(REFUSED));
        steps.current = pop(steps.current);
        setRoll(step.lastRollBefore, active);
        const waitsAgain = step.surgeBefore > 0 && surgeFor(active) === 0 ? ` · Blood Surge +${step.surgeBefore} waits again` : "";
        setSurge(active, step.surgeBefore);
        // Undo prints no receipt: the undone one goes, and a note says what was taken back.
        setEntries((list) => list.filter((e) => e.id !== step.entryId));
        setNotice(`Undid ${step.kind === "tap" ? "tap: " : ""}${step.input}${waitsAgain}${note}`);
        return done(null);
      }

      // reroll: run the same command again from the text and roll it started on.
      const opened = readSheet(step.before);
      const again = parseCommand(step.input, opened.ok ? opened.sheet : active.sheet);
      if (again === null) return done(fail("Nothing to reroll yet"));
      const rollNow = lastRoll.current;
      const surgeNow = surgeFor(active);
      setRoll(step.lastRollBefore, active);
      setSurge(active, step.surgeBefore);
      const { result, text } = exec(step.input, again, step.before, active);
      const note = apply(active, text);
      if (note === null) {
        lastRoll.current = rollNow;
        setSurge(active, surgeNow);
        return done(fail(REFUSED));
      }
      if (again.kind === "remorse") setRoll(null, active);
      else if (result.entry.roll) setRoll(result.entry.roll, active);
      setSurge(active, surgeAfter(again.kind, result, step.surgeBefore));
      const entry = rollReceipt({ ...result.entry, text: `Reroll. ${result.entry.text}${note}` }, again.kind, step.lastRollBefore);
      steps.current = [...pop(steps.current), { ...step, entryId: entry.id, after: text }];
      return done(show(entry, step.entryId));
    }

    const before = active.text;
    const rollBefore = rollFor(active);
    const surgeBefore = surgeFor(active);
    const { result, text } = exec(input, cmd, before, active);
    const note = apply(active, text);
    if (note === null) return done(fail(REFUSED));
    // A Remorse check can't be re-rolled with Willpower: it leaves no roll for `willpower`.
    if (cmd.kind === "remorse") setRoll(null, active);
    else if (result.entry.roll) setRoll(result.entry.roll, active);
    setSurge(active, surgeAfter(cmd.kind, result, surgeBefore));
    const entry = rollReceipt(note ? { ...result.entry, text: result.entry.text + note } : result.entry, cmd.kind, rollBefore);
    if (result.entry.kind !== "error" && (text !== before || ROLLS.has(cmd.kind))) {
      steps.current = push(steps.current, { input, entryId: entry.id, storageKey: active.storageKey, before, after: text, lastRollBefore: rollBefore, surgeBefore, kind: cmd.kind });
    }
    if (result.clearLog) {
      setEntries([]);
      return done(entry);
    }
    return done(show(entry));
  }

  return { entries, history, run, surge: active === null ? 0 : (surgeView.get(active.storageKey) ?? 0), notice };
}
