import { useEffect, useRef } from "react";
import { MiniReceipt, Receipt } from "./receipt";
import type { ReceiptFocus } from "./use-receipt-focus";
import type { TimedEntry } from "./use-roll-log";

/**
 * The newest `limit` receipts, newest first: the focused one in full (its heading dismisses it), every other one as a
 * one-line button that brings it into focus. At most one is in focus.
 *
 * Opening or dismissing swaps a button for an article (or back), which would drop keyboard focus to the page; after a
 * tap the keyboard moves to the opened receipt's heading, or back to the line just folded. A new roll never moves it.
 */
export function ReceiptList({
  entries,
  focus,
  limit,
  freshId,
  notice,
}: {
  entries: TimedEntry[];
  focus: ReceiptFocus;
  limit: number;
  freshId?: number;
  /** What the last undo took back, shown above the receipts. */
  notice?: string | null;
}) {
  const list = useRef<HTMLDivElement>(null);
  /** Set by a tap (an event handler, never during render); used once after the next render. */
  const moveTo = useRef<{ open: boolean; id: number } | null>(null);

  useEffect(() => {
    const m = moveTo.current;
    if (!m) return;
    moveTo.current = null;
    const target = m.open
      ? list.current?.querySelector<HTMLElement>("article.rc button.rc-top, article.rc .rc-s-b")
      : list.current?.querySelector<HTMLElement>(`button.mini-b[data-rid="${m.id}"]`);
    target?.focus();
  });

  return (
    <div className="rlist" ref={list}>
      {notice && (
        <p className="rnote" role="status">
          {notice}
        </p>
      )}
      {entries.slice(0, limit).map((e) =>
        e.id === focus.id ? (
          <Receipt
            key={e.id}
            e={e}
            fresh={e.id === freshId}
            onDismiss={() => {
              focus.set(null);
              moveTo.current = { open: false, id: e.id };
            }}
          />
        ) : (
          <button
            key={e.id}
            type="button"
            className="mini-b"
            data-rid={e.id}
            aria-expanded={false}
            onClick={() => {
              focus.set(e.id);
              moveTo.current = { open: true, id: e.id };
            }}
          >
            <MiniReceipt e={e} />
          </button>
        ),
      )}
    </div>
  );
}
