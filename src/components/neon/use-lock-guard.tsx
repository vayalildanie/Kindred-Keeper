"use client";

import { useState, type ReactNode } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { shortfalls } from "@/lib/powers/qualify";

export interface LockGuard {
  /** Runs `go` at once, or first shows the reminder when a power or rite on the sheet misses what it needs. */
  guard(go: () => void): void;
  /** The reminder, or null: render it where the guard is used. */
  dialog: ReactNode;
}

/**
 * 1.05 part B: the reminder at Lock and at the end of a spending session. It lists every power and rite missing an
 * amalgam or prerequisite; "Lock anyway" goes ahead, "Keep editing" stays. It never stops the lock.
 */
export function useLockGuard(active: ActiveSheet | null): LockGuard {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const list = active ? shortfalls(active.sheet) : [];
  const guard = (go: () => void) => {
    if (list.length === 0) go();
    else setPending(() => go);
  };
  const dialog =
    pending && list.length > 0 ? (
      <div className="pick-wrap">
        <div role="dialog" aria-label="Some powers are missing what they need" className="card pick">
          <div className="ch">
            <h3 className="h">Some powers are missing what they need</h3>
          </div>
          <ul className="pw">
            {list.map((s) => (
              <li key={s.label}>
                {s.label} needs {s.needs.join(", ")}
              </li>
            ))}
          </ul>
          <p className="hint">The sheet still opens either way; these show as notes until they&apos;re met.</p>
          <div className="choosers">
            <button type="button" className="btn ghost" onClick={() => setPending(null)}>
              Keep editing
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const go = pending;
                setPending(null);
                go();
              }}
            >
              Lock anyway
            </button>
          </div>
        </div>
      </div>
    ) : null;
  return { guard, dialog };
}
