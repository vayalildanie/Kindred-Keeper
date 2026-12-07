/**
 * Import and export of character files (spec: "Matching a re-imported file", option B).
 * Import stores nothing when the file does not open; warnings come back for display.
 */
import { asNewCopy, matchImport } from "@/lib/sheet/match";
import { readSheet } from "@/lib/sheet/read";
import { closeOpenReceipts, withoutReceipts } from "@/lib/sheet/receipts";
import type { Warning } from "@/lib/sheet/types";
import { StorageError, createSheet, listSheets, saveText, type StorageFailure } from "./sheets";

export type ImportResult =
  | { kind: "error"; message: string; line: number | null }
  | { kind: "stored"; storageKey: string; replaced: boolean; warnings: Warning[] }
  | { kind: "ask-renamed"; storageKey: string; oldName: string; newName: string; text: string; warnings: Warning[] };

export type PendingRename = Extract<ImportResult, { kind: "ask-renamed" }>;

const storageMessage = (reason: StorageFailure) =>
  reason === "quota" ? "Couldn't save: storage is full" : "Couldn't save: storage unavailable";

function storeNew(text: string, warnings: Warning[]): ImportResult {
  try {
    return { kind: "stored", storageKey: createSheet(text), replaced: false, warnings };
  } catch (e) {
    if (e instanceof StorageError) return { kind: "error", message: storageMessage(e.reason), line: null };
    throw e;
  }
}

function storeOver(storageKey: string, text: string, warnings: Warning[]): ImportResult {
  const saved = saveText(storageKey, text);
  if (!saved.ok) return { kind: "error", message: storageMessage(saved.reason), line: null };
  return { kind: "stored", storageKey, replaced: true, warnings };
}

/** Stores an imported file. A receipt left open in it (an editing stretch, a spending session) is closed (1.05). */
export function importText(file: string): ImportResult {
  const r = readSheet(file);
  if (!r.ok) return { kind: "error", message: r.error.message, line: r.error.line };
  const text = closeOpenReceipts(file);
  const decision = matchImport(r.sheet, listSheets());
  if (decision.kind === "new") return storeNew(text, r.warnings);
  if (decision.kind === "replace") return storeOver(decision.storageKey, text, r.warnings);
  return { kind: "ask-renamed", storageKey: decision.storageKey, oldName: decision.oldName, newName: r.sheet.name, text, warnings: r.warnings };
}

/** The answer to "Same character renamed, or a new one?". */
export function answerRenamed(pending: PendingRename, answer: "renamed" | "new"): ImportResult {
  if (answer === "renamed") return storeOver(pending.storageKey, pending.text, pending.warnings);
  return storeNew(asNewCopy(pending.text), pending.warnings);
}

/**
 * The download for a character, named after it: its stored text with any open receipt closed, and with no receipts
 * section when the Include Receipts setting is off (1.05).
 */
export function exportFile(stored: string, name: string, opts: { includeReceipts: boolean }): { filename: string; text: string } {
  const closed = closeOpenReceipts(stored);
  const text = opts.includeReceipts ? closed : withoutReceipts(closed);
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return { filename: `${slug || "character"}.yaml`, text };
}
