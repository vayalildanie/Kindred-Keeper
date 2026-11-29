/**
 * Writes expected.json / warnings.json (or error.txt) for every case in
 * schema/sheet-fixtures/ from the current readSheet. Read every generated file
 * against the format spec before committing it: a wrong value is a reader bug.
 *
 *   npx tsx scripts/sheet-fixtures.ts --write
 */
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readSheet } from "../src/lib/sheet/read";

const ROOT = join(__dirname, "../schema/sheet-fixtures");
if (!process.argv.includes("--write")) {
  console.error("Pass --write to regenerate the fixture outputs.");
  process.exit(1);
}
for (const c of readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  const dir = join(ROOT, c);
  for (const f of ["expected.json", "warnings.json", "error.txt"]) rmSync(join(dir, f), { force: true });
  const r = readSheet(readFileSync(join(dir, "input.yaml"), "utf8"));
  if (!r.ok) {
    writeFileSync(join(dir, "error.txt"), `line: ${r.error.line}\n${r.error.message}\n`);
  } else {
    writeFileSync(join(dir, "expected.json"), JSON.stringify(r.sheet, null, 2) + "\n");
    const warnings = r.warnings.map(({ code, path, line }) => ({ code, path, line }));
    writeFileSync(join(dir, "warnings.json"), JSON.stringify(warnings, null, 2) + "\n");
  }
  console.log(c, r.ok ? `ok, ${r.warnings.length} warnings` : `error line ${r.error.line}`);
}
