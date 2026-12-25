"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { canonicalKey } from "@/lib/sheet/names";
import { Card, PlainValue } from "./read-only";
import { useTouch } from "./use-touch";

/** As tall as its text; the stylesheet stops it at 15 lines, and then it scrolls. */
function fitHeight(el: HTMLTextAreaElement) {
  const { scrollTop } = el;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  // Measuring at "auto" loses the place in a long note.
  el.scrollTop = scrollTop;
}

export function StoryNotes({ active }: { active: ActiveSheet }) {
  const { sheet } = active;
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
  const composingRef = useRef(false);
  const widthRef = useRef<number | null>(null);
  const touch = useTouch();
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
    // Touch keyboards have no Shift+Enter: there Enter adds a line, and tapping outside finishes.
    if (e.key !== "Enter" || e.shiftKey || touch) return;
    if (composingRef.current || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.blur();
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
        <p className="hint">
          {touch
            ? "Saved as you type. Tap outside the box when you're done."
            : "Saved as you type. Shift+Enter adds a line; Enter finishes."}
        </p>
      </div>
    </Card>
  );
}
