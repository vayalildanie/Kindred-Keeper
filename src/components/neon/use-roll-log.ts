"use client";

import { useRef, useState } from "react";
import { editErrorMessage, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { parseCommand } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { runCommand, type LogEntry } from "@/lib/rules/run-command";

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

/** The receipts for this visit (kept in memory only; a reload starts a fresh list). */
export function useRollLog(active: ActiveSheet | null): RollLog {
  const [entries, setEntries] = useState<TimedEntry[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const lastRoll = useRef<Roll | null>(null);
  const nextId = useRef(1);

  function run(raw: string): TimedEntry | null {
    const input = raw.trim();
    if (!input || active === null) return null;
    setHistory((h) => [...h.slice(-49), input]);
    const cmd = parseCommand(input, active.sheet);
    if (cmd === null) return null;
    let result: ReturnType<typeof runCommand>;
    try {
      result = runCommand(cmd, input, { text: active.text, sheet: active.sheet, lastRoll: lastRoll.current });
    } catch (e) {
      result = { entry: { input, kind: "error", text: editErrorMessage(e) } };
    }
    if (result.text !== undefined) active.actions.applyText(result.text);
    if (result.entry.roll) lastRoll.current = result.entry.roll;
    const id = nextId.current;
    nextId.current = id + 1;
    const entry: TimedEntry = { ...result.entry, id, time: Date.now() };
    setEntries((list) => (result.clearLog ? [] : [entry, ...list].slice(0, 60)));
    return entry;
  }

  return { entries, history, run };
}
