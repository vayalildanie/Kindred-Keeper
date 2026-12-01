import { MiniReceipt, Receipt } from "./receipt";
import type { ReceiptFocus } from "./use-receipt-focus";
import type { TimedEntry } from "./use-roll-log";

/**
 * The newest `limit` receipts, newest first: the focused one in full (its heading dismisses it), every other one as a
 * one-line button that brings it into focus. At most one is in focus.
 */
export function ReceiptList({ entries, focus, limit, freshId }: { entries: TimedEntry[]; focus: ReceiptFocus; limit: number; freshId?: number }) {
  return (
    <div className="rlist">
      {entries.slice(0, limit).map((e) =>
        e.id === focus.id ? (
          <Receipt key={e.id} e={e} fresh={e.id === freshId} onDismiss={() => focus.set(null)} />
        ) : (
          <button key={e.id} type="button" className="mini-b" aria-expanded={false} onClick={() => focus.set(e.id)}>
            <MiniReceipt e={e} />
          </button>
        ),
      )}
    </div>
  );
}
