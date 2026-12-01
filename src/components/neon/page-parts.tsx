import type { ReactNode } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import type { ReceiptFocus } from "./use-receipt-focus";
import type { RollLog } from "./use-roll-log";

export type PageKey = "core" | "powers" | "story" | "advance" | "more";

export const PAGES: readonly (readonly [PageKey, string, string])[] = [
  ["core", "Core", "◉"],
  ["powers", "Powers", "✦"],
  ["story", "Story", "¶"],
  ["advance", "Advance", "▲"],
  ["more", "More", "☰"],
];

export interface PageProps {
  active: ActiveSheet;
  log: RollLog;
  /** Appends a trait name to the command line ("dex" → "dex + stealth"). */
  addToCommand(name: string): void;
  /** Runs a command as if typed (buttons such as Rouse). */
  runCommand(input: string): void;
  /** Receipts folded or not (shared by the side panel and the block on Core on phones). */
  receipts: { open: boolean; toggle(): void; show(): void };
  /** The one receipt in focus (shared by the side panel and the block on Core on phones). */
  focus: ReceiptFocus;
}

/** The "Receipts" heading as a fold button; the chevron is hidden from screen readers. */
export function ReceiptsToggle({ open, toggle }: Pick<PageProps["receipts"], "open" | "toggle">) {
  return (
    <button type="button" className="rtg" aria-expanded={open} onClick={toggle}>
      Receipts
      <span className="chev" aria-hidden="true">
        {open ? "▾" : "▸"}
      </span>
    </button>
  );
}

export const EDIT_HINT = "To change these: Export, edit in a text editor, Import.";

/** The page heading: a neon sign, an optional "From your file" ribbon, and a line of help. */
export function PageHead({ title, sub, file }: { title: string; sub: ReactNode; file?: boolean }) {
  return (
    <div className="ph">
      <h2 className="sign">{title}</h2>
      {file && <span className="rob">From your file</span>}
      <p>{sub}</p>
    </div>
  );
}
