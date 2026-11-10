import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, test } from "vitest";

const root = process.cwd();
const EXEMPT = "src/config/site.ts";
const FORBIDDEN = ["sanguinesheet", "cdarkmoon", "servheim", "ko-fi.com/cdarkmoon"];
const TEXT_EXT = /\.(ts|tsx|js|jsx|mjs|css|json|html|md|svg|txt|webmanifest)$/i;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("provenance", () => {
  test("no file references the reference app", () => {
    const offenders: string[] = [];
    for (const file of [...walk(join(root, "src")), ...walk(join(root, "public"))]) {
      const rel = relative(root, file).split(sep).join("/");
      if (rel === EXEMPT || !TEXT_EXT.test(rel)) continue;
      const text = readFileSync(file, "utf8").toLowerCase();
      for (const term of FORBIDDEN) {
        if (text.includes(term)) offenders.push(`${rel}: ${term}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("license keeps both copyright lines", () => {
    const license = readFileSync(join(root, "LICENSE"), "utf8");
    const a = license.indexOf("Copyright (c) 2025 JCodesMore");
    const b = license.indexOf("Copyright (c) 2026 Daniel Vayalil");
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);
  });
});
