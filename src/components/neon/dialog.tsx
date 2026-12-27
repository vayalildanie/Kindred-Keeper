"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The app's pop-up: a titled box over the page, closed with ✕ or Escape. */
export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
  }, [title]);
  return (
    <div className="pick-wrap">
      <div
        ref={box}
        role="dialog"
        aria-label={title}
        className="card pick"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <div className="ch">
          <h3 className="h">{title}</h3>
          <button type="button" className="btn ghost" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
