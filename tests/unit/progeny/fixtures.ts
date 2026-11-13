import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/** Shared contract fixtures produced by Python (`backend/tests/test_fixtures.py`). */
export const FIXTURES_DIR = path.resolve(__dirname, "../../../schema/fixtures");

export interface FixtureCase {
  name: string;
  /** Parsed `input.json` (UTF-8, optional BOM stripped). */
  input: unknown;
  /** Success cases: exact `expected.json` text and parsed `warnings.json`. */
  expectedText?: string;
  warnings?: string[];
  /** Error cases: the non-empty lines of `error.txt`. */
  errorLines?: string[];
}

function readText(file: string): string {
  return readFileSync(file, "utf8").replace(/^﻿/, "");
}

export function loadFixtureCases(): FixtureCase[] {
  return readdirSync(FIXTURES_DIR)
    .filter((name) => statSync(path.join(FIXTURES_DIR, name)).isDirectory())
    .sort()
    .map((name) => {
      const dir = path.join(FIXTURES_DIR, name);
      const input: unknown = JSON.parse(readText(path.join(dir, "input.json")));
      const errorFile = path.join(dir, "error.txt");
      if (existsSync(errorFile)) {
        const errorLines = readText(errorFile)
          .split(/\r?\n/)
          .filter((line) => line.trim() !== "");
        return { name, input, errorLines };
      }
      return {
        name,
        input,
        expectedText: readFileSync(path.join(dir, "expected.json"), "utf8"),
        warnings: JSON.parse(readText(path.join(dir, "warnings.json"))) as string[],
      };
    });
}
