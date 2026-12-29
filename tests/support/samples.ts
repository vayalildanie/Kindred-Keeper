/** Character texts the tests share: every sample file by name, and the smallest one that opens. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { disciplinesSection } from "@/lib/sheet/blank";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet } from "@/lib/sheet/types";

export function openSheet(text: string): Sheet {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}

/** Ana the Brujah with 5 Health and 5 Willpower boxes, and the given lines under `tracking:`. */
export function small(tracking = ""): string {
  const lines = tracking.split("\n").filter(Boolean).map((l) => `  ${l}\n`).join("");
  return `sheet: 1.05\nname: Ana\nclan: Brujah\nattributes:\n  stamina: 2\n  composure: 2\n  resolve: 3\n${disciplinesSection()}${lines ? `tracking:\n${lines}` : ""}`;
}

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");
const FIXTURES = "schema/sheet-fixtures";

/** Every sample that opens; line endings are LF, except in the fixture that is about them. */
export const SAMPLES: readonly { name: string; text: string }[] = [
  { name: "marguerite", text: read("tests/e2e/fixtures/marguerite.yaml") },
  ...readdirSync(join(root, "templates/examples")).filter((f) => f.endsWith(".yaml")).map((f) => ({ name: f.replace(".yaml", ""), text: read(`templates/examples/${f}`) })),
  ...readdirSync(join(root, FIXTURES), { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("err-"))
    .map((d) => ({ name: d.name, text: d.name === "bom-crlf" ? readFileSync(join(root, FIXTURES, d.name, "input.yaml"), "utf8") : read(`${FIXTURES}/${d.name}/input.yaml`) })),
];

export const sample = (name: string): string => {
  const hit = SAMPLES.find((s) => s.name === name);
  if (!hit) throw new Error(`No sample called ${name}`);
  return hit.text;
};
