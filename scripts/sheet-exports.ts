/**
 * Files as the app exports them, for the Python reader: sample characters after a fixed list of edits and commands.
 *
 *   npx tsx scripts/sheet-exports.ts --write
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lastRollFrom, nextNo, toReceipt, waitingSurge } from "../src/lib/rules/receipt-entry";
import { parseCommand } from "../src/lib/rules/command";
import { runCommand } from "../src/lib/rules/run-command";
import { diffSheets } from "../src/lib/sheet/changes";
import { ensureId } from "../src/lib/sheet/edit";
import { writeReceipts } from "../src/lib/sheet/receipts";
import { exportFile } from "../src/lib/storage/import-file";
import { FILE_EDITS } from "../tests/support/file-edits";
import { openSheet, sample } from "../tests/support/samples";

const CHARACTERS = ["kitchen-sink", "marguerite", "danny-v", "dracula-xp-test"];
const COMMANDS = ["(dex, stealth) diff 2 + bs", "willpower", "bs", "rouse 2", "dmg 2", "mend", "stain 1", "remorse", "rest", "xp +3"];

/** Runs a command and saves its receipt, as the roll log does. */
function play(text: string, line: string, rng: () => number): string {
  const sheet = openSheet(text);
  const cmd = parseCommand(line, sheet)!;
  const res = runCommand(cmd, line, { text, sheet, lastRoll: lastRollFrom(sheet.receipts), rng, surge: waitingSurge(sheet.receipts) });
  if (res.entry.kind === "error") return text;
  const after = res.text ?? text;
  const receipt = toReceipt(res.entry, cmd.kind, nextNo(sheet.receipts), new Date(2026, 11, 28, 21, 15), diffSheets(sheet, openSheet(after)));
  return writeReceipts(after, [...sheet.receipts, receipt]);
}

export function exportCases(): { name: string; text: string }[] {
  return CHARACTERS.map((name) => {
    let text = ensureId(sample(name), () => "kk-e4b0a7").text;
    for (const e of FILE_EDITS) if (!e.removes && !["setClan", "writeId"].includes(e.fn)) text = e.run(text, openSheet(text)) ?? text;
    let face = 0;
    for (const line of COMMANDS) text = play(text, line, () => (face = (face + 7) % 10) + 1);
    return { name, text: exportFile(text, name, { includeReceipts: true }).text };
  });
}

if (process.argv.includes("--write")) {
  for (const { name, text } of exportCases()) {
    const dir = join("schema/sheet-exports", name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "input.yaml"), text);
    writeFileSync(join(dir, "expected.json"), JSON.stringify(openSheet(text), null, 2) + "\n");
    console.log(name);
  }
}
