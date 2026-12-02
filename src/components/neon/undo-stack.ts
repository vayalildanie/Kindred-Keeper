/**
 * The undo stack behind `undo` and `reroll` (no React). Each step keeps the sheet text before and after one
 * command or one tap on the sheet, so undo can restore it and reroll can run a command again from the same start.
 */
import type { Command } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";

export interface Step {
  input: string;
  /** The receipt the command printed, removed again on undo (0: a tap, which prints none). */
  entryId: number;
  storageKey: string | null;
  before: string;
  after: string;
  /** The roll `willpower` would have used before this command. */
  lastRollBefore: Roll | null;
  /** Blood Surge dice waiting before this command (0: none). */
  surgeBefore: number;
  /** "tap": a tap on the sheet (Hunger, Health …), taken into the history before the next command. */
  kind: Command["kind"] | "tap";
}

export const UNDO_LIMIT = 30;

/** Build values: these commands need editing unlocked (More → Lock editing). */
const BUILD: ReadonlySet<Step["kind"]> = new Set(["xp"]);

export function push(steps: readonly Step[], step: Step): Step[] {
  return [...steps.slice(-(UNDO_LIMIT - 1)), step];
}

export function pop(steps: readonly Step[]): Step[] {
  return steps.slice(0, -1);
}

/**
 * The newest step, if the sheet still matches what it left behind. Otherwise why not: `clear` says the whole stack
 * is stale (an import or another character changed the sheet; taps are taken in as steps first); a locked build step is kept for later.
 */
export function top(
  steps: readonly Step[],
  now: { storageKey: string | null; text: string; locked: boolean },
): { ok: true; step: Step } | { ok: false; message: string; clear: boolean } {
  const step = steps[steps.length - 1];
  if (!step) return { ok: false, message: "Nothing to undo", clear: false };
  if (step.storageKey !== now.storageKey || step.after !== now.text) {
    return { ok: false, clear: true, message: `The sheet changed since "${step.input}" (an import or another character), so undo stops here` };
  }
  if (now.locked && BUILD.has(step.kind)) return { ok: false, clear: false, message: `Unlock editing (More) to take back "${step.input}"` };
  return { ok: true, step };
}
