"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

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

/** Asks before something is taken out of the character's file. Cancel has the focus. */
export function ConfirmRemove(props: { title: string; detail: string; children?: ReactNode; onCancel(): void; onRemove(): void }) {
  const { title, detail, children, onCancel, onRemove } = props;
  const id = useId();
  return (
    <div
      className="pick-wrap"
      role="presentation"
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby={id} className="card pick">
        <div className="ch">
          <h3 id={id} className="h">
            {title}
          </h3>
        </div>
        {children}
        <p className="hint">{detail}</p>
        <div className="choosers">
          <button type="button" className="btn ghost" autoFocus onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={onRemove}>
            Remove
          </button>
        </div>
      </section>
    </div>
  );
}
