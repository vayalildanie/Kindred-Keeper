import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createSheet, setActiveKey } from "@/lib/storage/sheets";

export const MARGUERITE = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

/** Stores Marguerite (Hunger 2) as the active character and returns her storage key. */
export function seedMarguerite(text = MARGUERITE): string {
  const key = createSheet(text);
  setActiveKey(key);
  return key;
}
