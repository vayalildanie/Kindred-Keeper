"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { expandSkillToken } from "@/lib/rules/aliases";
import { completeAt } from "@/lib/rules/command";
import { UNLOCKED } from "./use-roll-log";
import type { Sheet } from "@/lib/sheet/types";

export interface Chip {
  label: string;
  command: string;
  hot?: boolean;
  /** Starts the housekeeping group: an aria-hidden spacer is drawn before this chip. */
  gapBefore?: boolean;
  /** Called instead of running `command` (Diff and Willpower edit the line being typed). */
  onPress?: () => void;
  /** Shown dimmed, and does nothing. Not `disabled`: pressing it must not take the focus and close the pop-up. */
  dim?: boolean;
  /** Ringed: the line is this chip's command, and pressing it again runs it (Willpower). Read out as a pressed button. */
  on?: boolean;
}

export interface CommandBarProps {
  value: string;
  onChange(value: string): void;
  onRun(input: string): void;
  onChip(command: string): void;
  history: string[];
  chips: Chip[];
  sheet: Sheet;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Id of the text saying why the typed command can't run, while the pop-up shows one. */
  describedBy?: string;
  /** Unlocked (1.05): no command line, only a line saying so and a Lock button. */
  locked: boolean;
  onLock(): void;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/** The command line: Enter runs, ArrowUp/Down walk history, Tab completes, "/" focuses, Esc blurs. */
export function CommandBar(props: CommandBarProps) {
  if (!props.locked) {
    return (
      <div className="dock">
        <div className="bar unl">
          <span className="gl" aria-hidden="true">
            ›
          </span>
          <p className="unl-t">{UNLOCKED}</p>
          <button type="button" className="go ready lockb" onClick={props.onLock}>
            Lock
          </button>
        </div>
      </div>
    );
  }
  return <CommandLine {...props} />;
}

const countChar = (s: string, ch: string): number => s.split(ch).length - 1;

/**
 * Pure keystroke editor for parenthesized dice pools in a `;`-chained command line:
 * - `(`: auto-pairs `()` (or wraps selection) when the current `;`-segment has no unclosed or unmatched parens.
 * - `Backspace`: deletes both parens of an empty `(|)`.
 * - `,` / `)` / `" "`: inside an open `(...)`, auto-expands a skill prefix before the cursor via `expandSkillToken`,
 *   preserving leading slot whitespace, and steps over an existing closing `)` instead of doubling it.
 */
export function applyPoolKey(
  value: string,
  start: number,
  end: number,
  key: string,
): { value: string; cursor: number } | null {
  const segStart = start === 0 ? 0 : value.lastIndexOf(";", start - 1) + 1;
  const nextSemi = value.indexOf(";", end);
  const segEnd = nextSemi < 0 ? value.length : nextSemi;

  if (key === "(") {
    const selected = value.slice(start, end);
    if (/[();]/.test(selected)) return null;
    const segBefore = value.slice(segStart, start);
    const segAfter = value.slice(end, segEnd);
    const opensBefore = countChar(segBefore, "(");
    const closesBefore = countChar(segBefore, ")");
    const opensTotal = opensBefore + countChar(segAfter, "(");
    const closesTotal = closesBefore + countChar(segAfter, ")");
    if (opensBefore !== closesBefore || opensTotal !== closesTotal) return null;
    return {
      value: `${value.slice(0, start)}(${selected})${value.slice(end)}`,
      cursor: start === end ? start + 1 : end + 2,
    };
  }

  if (key === "Backspace") {
    if (start === end && start > 0 && value[start - 1] === "(" && value[start] === ")") {
      return {
        value: value.slice(0, start - 1) + value.slice(start + 1),
        cursor: start - 1,
      };
    }
    return null;
  }

  if (key === "," || key === ")" || key === " ") {
    if (start !== end) return null;
    const segBefore = value.slice(segStart, start);
    const lastOpen = segBefore.lastIndexOf("(");
    const lastClose = segBefore.lastIndexOf(")");
    if (lastOpen <= lastClose) return null;

    const openIdx = segStart + lastOpen;
    const commaIdx = value.lastIndexOf(",", start - 1);
    const slotStart = (commaIdx > openIdx ? commaIdx : openIdx) + 1;
    const rawSlot = value.slice(slotStart, start);
    const lead = rawSlot.match(/^\s*/)?.[0] ?? "";
    const token = rawSlot.slice(lead.length);
    const canExpand = !/^[a-z0-9_-]/i.test(value.slice(start));
    const expanded = canExpand ? expandSkillToken(token, key) : null;
    const stepOver = key === ")" && value[end] === ")";

    if (expanded === null && !stepOver) return null;

    const beforeSlot = value.slice(0, slotStart);
    const replacedSlot = expanded !== null ? `${lead}${expanded}` : rawSlot;
    const inserted = stepOver ? "" : key;
    const nextValue = `${beforeSlot}${replacedSlot}${inserted}${value.slice(end)}`;
    const nextCursor = beforeSlot.length + replacedSlot.length + 1;
    return { value: nextValue, cursor: nextCursor };
  }

  return null;
}

function deriveInsertedKey(
  prev: string,
  next: string,
  selectionStart: number | null,
): { start: number; key: "(" | "," | ")" | " " } | null {
  if (next.length !== prev.length + 1) return null;
  let pos = -1;
  if (
    selectionStart !== null &&
    selectionStart > 0 &&
    selectionStart <= next.length &&
    prev.slice(0, selectionStart - 1) === next.slice(0, selectionStart - 1) &&
    prev.slice(selectionStart - 1) === next.slice(selectionStart)
  ) {
    pos = selectionStart - 1;
  } else {
    let p = 0;
    while (p < prev.length && prev[p] === next[p]) p++;
    if (prev.slice(p) === next.slice(p + 1)) pos = p;
  }
  if (pos < 0) return null;
  const ch = next[pos];
  if (ch !== "(" && ch !== "," && ch !== ")" && ch !== " ") return null;
  if (
    ch === ")" &&
    pos === prev.length &&
    pos > 0 &&
    prev[pos - 1] === ")" &&
    (selectionStart === null || selectionStart === next.length)
  ) {
    pos = pos - 1;
  }
  return { start: pos, key: ch };
}

function CommandLine({ value, onChange, onRun, onChip, history, chips, sheet, inputRef, describedBy }: CommandBarProps) {
  const [cursor, setCursor] = useState<number | null>(null);
  const draft = useRef("");
  /** What to select once the new value is in the input; `start` equals `end` for a plain cursor. */
  const pendingCursor = useRef<{ start: number; end: number } | null>(null);
  const handledInKeyDown = useRef(false);

  useLayoutEffect(() => {
    const c = pendingCursor.current;
    if (c !== null) {
      pendingCursor.current = null;
      inputRef.current?.setSelectionRange(c.start, c.end);
    }
  }, [value, inputRef]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "/" && !isTyping(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [inputRef]);

  /** Where the player is in the history. An earlier command that was changed (Diff, a tapped trait) is a new line. */
  const at = cursor !== null && history[cursor] === value ? cursor : null;

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    handledInKeyDown.current = false;
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key;
      if (k === "(" || k === "Backspace" || k === "," || k === ")" || k === " ") {
        const start = e.currentTarget.selectionStart ?? value.length;
        const end = e.currentTarget.selectionEnd ?? start;
        const edit = applyPoolKey(value, start, end, k);
        if (edit !== null) {
          e.preventDefault();
          setCursor(null);
          if (edit.value === value) {
            e.currentTarget.setSelectionRange(edit.cursor, edit.cursor);
          } else {
            pendingCursor.current = { start: edit.cursor, end: edit.cursor };
            onChange(edit.value);
          }
          return;
        }
        if (k !== "Backspace") {
          handledInKeyDown.current = true;
        }
      }
    }

    if (e.key === "Enter") {
      e.preventDefault();
      setCursor(null);
      onRun(value);
    } else if (e.key === "ArrowUp" && history.length > 0) {
      e.preventDefault();
      if (at === null) draft.current = value;
      const next = at === null ? history.length - 1 : Math.max(0, at - 1);
      setCursor(next);
      onChange(history[next]);
    } else if (e.key === "ArrowDown" && at !== null) {
      e.preventDefault();
      const next = at + 1;
      if (next >= history.length) {
        setCursor(null);
        onChange(draft.current);
      } else {
        setCursor(next);
        onChange(history[next]);
      }
    } else if (e.key === "Tab" && value.trim()) {
      const done = completeAt(value, sheet, e.currentTarget.selectionStart ?? value.length);
      if (done !== null) {
        e.preventDefault();
        setCursor(null);
        const select = done.select ?? { start: done.cursor, end: done.cursor };
        if (done.value === value) {
          e.currentTarget.setSelectionRange(select.start, select.end);
        } else {
          pendingCursor.current = select;
          onChange(done.value);
        }
      }
    } else if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setCursor(null);
    const wasHandled = handledInKeyDown.current;
    handledInKeyDown.current = false;
    const rawNext = e.target.value;
    if (!wasHandled) {
      const inserted = deriveInsertedKey(value, rawNext, e.target.selectionStart);
      if (inserted !== null) {
        const edit = applyPoolKey(value, inserted.start, inserted.start, inserted.key);
        if (edit !== null) {
          if (edit.value === value) {
            e.target.value = edit.value;
            e.target.setSelectionRange(edit.cursor, edit.cursor);
          } else {
            pendingCursor.current = { start: edit.cursor, end: edit.cursor };
          }
          onChange(edit.value);
          return;
        }
      }
    }
    onChange(rawNext);
  }

  return (
    <div className="dock">
      <div className="bar">
        <span className="gl" aria-hidden="true">
          ›
        </span>
        <input
          id="kk-cmd"
          ref={inputRef}
          type="text"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Command line for rolls and commands"
          aria-describedby={describedBy}
          placeholder="try: (dex, stealth) diff 3 · bs · rouse · help"
          value={value}
          onChange={handleChange}
          onKeyDown={onKeyDown}
          onKeyUp={() => {
            handledInKeyDown.current = false;
          }}
        />
        <kbd className="slash">/</kbd>
        <button
          type="button"
          className={`go${value.trim() ? " ready" : ""}`}
          aria-label="Run command"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onRun(value)}
        >
          <span className="gt">Run</span> ⏎
        </button>
      </div>
      <div className="pal" onMouseDown={(e) => e.preventDefault()}>
        <p className="pal-h">
          try: <code>(dex, stealth) diff 3</code> · <code>bs</code> · <code>rouse</code> · <code>help</code>
        </p>
        <div className="chips" role="group" aria-label="Quick rolls">
          {chips.map((c) => (
            <Fragment key={c.command}>
              {c.gapBefore && <span className="chip-gap" aria-hidden="true" />}
              <button
                type="button"
                className={`chip${c.hot ? " hot" : ""}${c.on ? " sel" : ""}`}
                aria-disabled={c.dim || undefined}
                aria-pressed={c.on}
                onClick={() => {
                  if (c.dim) return;
                  if (c.onPress) c.onPress();
                  else onChip(c.command);
                }}
              >
                {c.label}
              </button>
            </Fragment>
          ))}
        </div>
        <p className="pal-f">
          <kbd>/</kbd> focus · <kbd>↑</kbd>
          <kbd>↓</kbd> history · <kbd>Tab</kbd> complete · <kbd>Enter</kbd> run · <kbd>Esc</kbd> close
        </p>
      </div>
    </div>
  );
}
