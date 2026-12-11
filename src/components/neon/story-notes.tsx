"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { canonicalKey } from "@/lib/sheet/names";
import { Card, PlainValue } from "./read-only";

function fitHeight(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

export function StoryNotes({ active }: { active: ActiveSheet }) {
  const { sheet } = active;
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
  const composingRef = useRef(false);
  const widthRef = useRef<number | null>(null);
  const value = sheet.notes ?? "";

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    fitHeight(el);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w === undefined || w === widthRef.current) return;
      widthRef.current = w;
      fitHeight(el);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [value]);

  if (sheet.notes === null) {
    const structured = sheet.extras.find((x) => canonicalKey(x.key) === "notes");
    if (!structured) return null;
    return (
      <Card title="Notes" file className="s12">
        <p className="hint">These notes use structured YAML. Edit them in your file.</p>
        <PlainValue value={structured.value} />
      </Card>
    );
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (composingRef.current || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.blur();
  }

  function insertBreak() {
    const el = boxRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + "\n" + value.slice(end);
    active.actions.setNotes(next);
    requestAnimationFrame(() => {
      const target = boxRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(start + 1, start + 1);
    });
  }

  return (
    <Card title="Notes" className="s12">
      <textarea
        ref={boxRef}
        aria-label="Notes"
        className="notes-box"
        rows={3}
        value={value}
        onChange={(e) => active.actions.setNotes(e.target.value)}
        onKeyDown={onKeyDown}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
      />
      <div className="notes-foot">
        <p className="hint">Saved as you type. Shift+Enter adds a line; Enter finishes.</p>
        <button type="button" className="btn" onClick={insertBreak}>
          Insert line break
        </button>
      </div>
    </Card>
  );
}
