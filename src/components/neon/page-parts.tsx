import type { ReceiptsOpen } from "./use-receipts-open";
import type { ReactNode } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import type { Drafts } from "./use-drafts";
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
  receipts: ReceiptsOpen;
  /** The one receipt in focus (shared by the side panel and the block on Core on phones). */
  focus: ReceiptFocus;
  /** Whether the Dice Symbols setting is enabled on this device. */
  diceSymbols: boolean;
  /** Story's half-typed forms, kept while the player is on another page (1.13). */
  drafts: Drafts;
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
export function PageHead({ title, sub, file, locked }: { title: string; sub: ReactNode; file?: boolean; locked?: boolean }) {
  return (
    <div className="ph">
      <h2 className="sign">{title}</h2>
      {file && <span className="rob">From your file</span>}
      {locked && <span className="rob lock">Locked</span>}
      <p>{sub}</p>
    </div>
  );
}

const FIVE = [1, 2, 3, 4, 5];

/** Five dot buttons: tap one to set the value there, tap the current top dot to lower it by one. */
export function Dots({ name, value, disabled, onChange }: { name: string; value: number; disabled: boolean; onChange(v: number): void }) {
  return (
    <span className="dots" role="group" aria-label={`${name}: ${value} of 5`}>
      {FIVE.map((i) => (
        <button
          key={i}
          type="button"
          className={`dot${i <= value ? " on" : ""}`}
          aria-label={i === value ? `${name} ${i}, tap to lower` : `Set ${name} to ${i}`}
          disabled={disabled}
          onClick={() => onChange(i === value ? i - 1 : i)}
        />
      ))}
    </span>
  );
}
