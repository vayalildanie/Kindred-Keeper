import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, test } from "vitest";
import { CREDITS } from "@/config/site";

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

  test("the license names only the project's own author", () => {
    const license = readFileSync(join(root, "LICENSE"), "utf8");
    expect(license).toContain("Copyright (c) 2026 Daniel Vayalil");
    expect(license).not.toContain("JCodesMore");
  });

  test("nothing from the original scaffold template is left", () => {
    expect(Object.keys(CREDITS)).not.toContain("template");
    const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
    for (const leftover of ["--sidebar", "--chart-", "--popover", "--secondary", "--destructive", ".dark", "custom-variant"]) {
      expect(css, leftover).not.toContain(leftover);
    }
  });
});
