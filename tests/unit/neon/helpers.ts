import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";
import { createSheet, setActiveKey } from "@/lib/storage/sheets";

export const MARGUERITE = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

/** Stores Marguerite (Hunger 2) as the active character and returns her storage key. */
export function seedMarguerite(text = MARGUERITE): string {
  const key = createSheet(text);
  setActiveKey(key);
  return key;
}

/** The next dice land on these faces (1 to 10), then every die on `then`. */
export function rollFaces(faces: number[], then = 4) {
  let i = 0;
  return vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = (i < faces.length ? faces[i++] : then) - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
}
