"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { completeLast } from "@/lib/rules/command";
import { UNLOCKED } from "./use-roll-log";
import type { Sheet } from "@/lib/sheet/types";

export interface Chip {
  label: string;
  command: string;
  hot?: boolean;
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

function CommandLine({ value, onChange, onRun, onChip, history, chips, sheet, inputRef }: CommandBarProps) {
  const [cursor, setCursor] = useState<number | null>(null);
  const draft = useRef("");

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

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      setCursor(null);
      onRun(value);
    } else if (e.key === "ArrowUp" && history.length > 0) {
      e.preventDefault();
      if (cursor === null) draft.current = value;
      const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      onChange(history[next]);
    } else if (e.key === "ArrowDown" && cursor !== null) {
      e.preventDefault();
      const next = cursor + 1;
      if (next >= history.length) {
        setCursor(null);
        onChange(draft.current);
      } else {
        setCursor(next);
        onChange(history[next]);
      }
    } else if (e.key === "Tab" && value.trim()) {
      const done = completeLast(value, sheet);
      if (done !== null) {
        e.preventDefault();
        onChange(done);
      }
    } else if (e.key === "Escape") {
      e.currentTarget.blur();
    }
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
          placeholder="try: dex + stealth diff 3 · rouse · help"
          value={value}
          onChange={(e) => {
            setCursor(null);
            onChange(e.target.value);
          }}
          onKeyDown={onKeyDown}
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
          try: <code>dex + stealth diff 3</code> · <code>rouse</code> · <code>help</code>
        </p>
        <div className="chips" role="group" aria-label="Quick rolls">
          {chips.map((c) => (
            <button key={c.command} type="button" className={`chip${c.hot ? " hot" : ""}`} onClick={() => onChip(c.command)}>
              {c.label}
            </button>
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
