"use client";

import { useEffect, useRef, useState } from "react";

/** How far past the pop-up's edges the mouse still counts as over it: the button hangs over the top right corner. */
const OVERHANG = 14;
const MARGIN = 4;

/**
 * The × that empties the command line, on the corner of "About to roll" while a mouse is over the pop-up (1.12).
 * Clicks go through the pop-up to the page behind it (`pointer-events: none`), so CSS `:hover` can't see the mouse there:
 * this compares its position with the pop-up's box. Not a tab stop: the keyboard is already in the command line.
 */
export function PreviewClear({ onClear }: { onClear: () => void }) {
  const button = useRef<HTMLButtonElement | null>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const box = button.current?.parentElement?.getBoundingClientRect();
      setNear(
        box !== undefined &&
          e.pointerType === "mouse" &&
          e.clientX > box.left - MARGIN &&
          e.clientX < box.right + OVERHANG &&
          e.clientY > box.top - OVERHANG &&
          e.clientY < box.bottom + MARGIN,
      );
    };
    const onLeave = () => setNear(false);
    const root = document.documentElement;
    document.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <button
      ref={button}
      type="button"
      className={`pv-x${near ? " near" : ""}`}
      tabIndex={-1}
      aria-label="Clear the command line"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClear}
    >
      ×
    </button>
  );
}
