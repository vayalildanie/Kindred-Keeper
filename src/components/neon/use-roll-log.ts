"use client";

import { useRef, useState } from "react";
import { editErrorMessage, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { parseCommand, type Command } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { runCommand, type LogEntry, type RunResult } from "@/lib/rules/run-command";
import { readSheet } from "@/lib/sheet/read";

export interface TimedEntry extends LogEntry {
  time: number;
}

export interface RollLog {
  /** Newest first, at most 60. */
  entries: TimedEntry[];
  /** Typed commands, oldest first, for ArrowUp/ArrowDown. */
  history: string[];
  run(input: string): TimedEntry | null;
}

/**
 * One command that can be taken back (v1.01): the text before and after it, so `undo` can
 * restore it and `reroll` can run it again from the same starting point.
 */
interface Step {
  input: string;
  entryId: number;
  storageKey: string | null;
  before: string;
  after: string;
  lastRollBefore: Roll | null;
  kind: Command["kind"];
}

const ROLLS: ReadonlySet<Command["kind"]> = new Set(["roll", "rouse", "wpReroll"]);
/** Build values: these commands need editing unlocked (More → Lock editing). */
const BUILD: ReadonlySet<Command["kind"]> = new Set(["xp"]);
const UNDO_LIMIT = 30;

/** The receipts for this visit (kept in memory only; a reload starts a fresh list). */
export function useRollLog(active: ActiveSheet | null): RollLog {
  const [entries, setEntries] = useState<TimedEntry[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const lastRoll = useRef<Roll | null>(null);
  const nextId = useRef(1);
  const steps = useRef<Step[]>([]);

  function receipt(entry: RunResult["entry"]): TimedEntry {
    const id = nextId.current;
    nextId.current = id + 1;
    return { ...entry, id, time: Date.now() };
  }

  function exec(input: string, cmd: Command, text: string, a: ActiveSheet): { result: RunResult; text: string } {
    if (a.locked && BUILD.has(cmd.kind)) {
      return { result: { entry: { input, kind: "error", text: "Unlock editing (More) to change experience" } }, text };
    }
    const r = readSheet(text);
    const sheet = r.ok ? r.sheet : a.sheet;
    let result: RunResult;
    try {
      result = runCommand(cmd, input, { text, sheet, lastRoll: lastRoll.current });
    } catch (e) {
      result = { entry: { input, kind: "error", text: editErrorMessage(e) } };
    }
    return { result, text: result.text ?? text };
  }

  /** The newest step, if the sheet still matches what it left behind; else a reason. */
  function lastStep(a: ActiveSheet): Step | string {
    const step = steps.current[steps.current.length - 1];
    if (!step) return "Nothing to undo";
    if (step.storageKey !== a.storageKey || step.after !== a.text) {
      steps.current = [];
      return `The sheet changed since "${step.input}" (a tap, an import or another character), so undo stops here`;
    }
    // The lock freezes build values, so taking back a build command waits for unlocking (the step is kept).
    if (a.locked && BUILD.has(step.kind)) return `Unlock editing (More) to take back "${step.input}"`;
    return step;
  }

  function run(raw: string): TimedEntry | null {
    const input = raw.trim();
    if (!input || active === null) return null;
    setHistory((h) => [...h.slice(-49), input]);
    const cmd = parseCommand(input, active.sheet);
    if (cmd === null) return null;
    const fail = (text: string) => {
      const entry = receipt({ input, kind: "error", text });
      setEntries((list) => [entry, ...list].slice(0, 60));
      return entry;
    };

    if (cmd.kind === "undo" || cmd.kind === "reroll") {
      const step = lastStep(active);
      if (typeof step === "string") return fail(cmd.kind === "reroll" && step === "Nothing to undo" ? "Nothing to reroll yet" : step);
      if (cmd.kind === "reroll" && !ROLLS.has(step.kind)) return fail(`Nothing to reroll: the last command was "${step.input}". Use undo to take it back`);
      steps.current = steps.current.slice(0, -1);
      lastRoll.current = step.lastRollBefore;

      if (cmd.kind === "undo") {
        if (step.before !== step.after) active.actions.applyText(step.before);
        const entry = receipt({ input, kind: "set", text: `Undid ${step.input}` });
        setEntries((list) => [entry, ...list.filter((e) => e.id !== step.entryId)].slice(0, 60));
        return entry;
      }

      // reroll: run the same command again from the text it started on.
      const opened = readSheet(step.before);
      const again = parseCommand(step.input, opened.ok ? opened.sheet : active.sheet);
      if (again === null) return fail("Nothing to reroll yet");
      const { result, text } = exec(step.input, again, step.before, active);
      if (text !== active.text) active.actions.applyText(text);
      const entry = receipt({ ...result.entry, text: `Reroll. ${result.entry.text}` });
      if (result.entry.roll) lastRoll.current = result.entry.roll;
      steps.current = [...steps.current, { ...step, entryId: entry.id, after: text }];
      setEntries((list) => [entry, ...list.filter((e) => e.id !== step.entryId)].slice(0, 60));
      return entry;
    }

    const { result, text } = exec(input, cmd, active.text, active);
    const before = active.text;
    const rollBefore = lastRoll.current;
    if (text !== before) active.actions.applyText(text);
    if (result.entry.roll) lastRoll.current = result.entry.roll;
    const entry = receipt(result.entry);
    if (result.entry.kind !== "error" && (text !== before || ROLLS.has(cmd.kind))) {
      steps.current = [
        ...steps.current.slice(-(UNDO_LIMIT - 1)),
        { input, entryId: entry.id, storageKey: active.storageKey, before, after: text, lastRollBefore: rollBefore, kind: cmd.kind },
      ];
    }
    setEntries((list) => (result.clearLog ? [] : [entry, ...list].slice(0, 60)));
    return entry;
  }

  return { entries, history, run };
}
