import { disciplinesSection } from "@/lib/sheet/blank";
import { readSheet } from "@/lib/sheet/read";

/** A 1.04 text: the sheet line, name and clan, then `body`; all 12 Disciplines at 0 are added when `body` has none. */
export function sheetText(body = "", clan = "Brujah", name = "Ana"): string {
  const head = `sheet: 1.04\nname: ${name}\nclan: ${clan}\n${body}`;
  return /^disciplines:/m.test(body) ? head : `${head}\n${disciplinesSection()}`;
}

/** An older-style test text made 1.04: `sheet: 1.04` on top, all 12 Disciplines at 0 after it unless it has some. */
export function as104(text: string): string {
  return /^disciplines:/m.test(text) ? `sheet: 1.04\n${text}` : `sheet: 1.04\n${text}${text.endsWith("\n") ? "" : "\n"}${disciplinesSection()}`;
}

/** Opens `sheetText(body, clan)`; throws if it cannot open. */
export function open(body: string, clan = "Brujah") {
  const r = readSheet(sheetText(body, clan));
  if (!r.ok) throw new Error(r.error.message);
  return r;
}
