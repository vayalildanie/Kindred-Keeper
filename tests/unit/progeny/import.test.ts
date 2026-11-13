// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { importCharacter, parseCharacterFile } from "@/lib/progeny/import";
import { ProgenyError } from "@/lib/progeny/normalize";
import { FIXTURES_DIR, loadFixtureCases } from "./fixtures";

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function frozenCopy(input: unknown): unknown {
  return deepFreeze(JSON.parse(JSON.stringify(input)) as unknown);
}

function catchError(fn: () => unknown): ProgenyError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ProgenyError);
    return error as ProgenyError;
  }
  throw new Error("expected a ProgenyError");
}

function dump(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n";
}

const BOM = "﻿";
const cases = loadFixtureCases();

describe("importCharacter: every shared fixture", () => {
  it("runs at least 35 cases", () => {
    expect(cases.length).toBeGreaterThanOrEqual(35);
  });

  it.each(cases.map((c) => [c.name, c] as const))("%s matches its files", (_name, c) => {
    const input = frozenCopy(c.input);
    if (c.errorLines !== undefined) {
      const error = catchError(() => importCharacter(input));
      for (const line of c.errorLines) expect(error.message).toContain(line);
    } else {
      const { document, warnings } = importCharacter(input);
      expect(dump(document)).toBe(c.expectedText);
      expect(warnings).toEqual(c.warnings);
    }
    expect(input).toEqual(c.input);
  });
});

describe("parseCharacterFile", () => {
  it("imports the BOM + CRLF fixture from raw text", () => {
    const dir = path.join(FIXTURES_DIR, "bom-crlf-input");
    const raw = readFileSync(path.join(dir, "input.json"), "utf8");
    expect(raw.startsWith(BOM)).toBe(true);
    expect(raw).toContain("\r\n");
    const expected = readFileSync(path.join(dir, "expected.json"), "utf8");
    expect(dump(parseCharacterFile(raw).document)).toBe(expected);
  });

  it.each([[""], ["   "], ["\n\t \r\n"], [BOM], [BOM + "  \n"]])(
    "rejects empty text %j",
    (text) => {
      expect(catchError(() => parseCharacterFile(text)).message).toBe("File is empty");
    },
  );

  it.each([["{"], ["nope"], ['{"version": }'], ["{} x"]])("rejects invalid JSON %j", (text) => {
    expect(catchError(() => parseCharacterFile(text)).message).toBe("File is not valid JSON");
  });

  it.each([["null"], ["[]"], ['"x"'], ["3"], ["true"]])("rejects non-object JSON %s", (text) => {
    expect(catchError(() => parseCharacterFile(text)).message).toBe(
      "Character must be a JSON object",
    );
  });

  it("surfaces migration errors", () => {
    const error = catchError(() => parseCharacterFile('{"version":"progeny_9.9.9"}'));
    expect(error.message).toContain("Unsupported version 'progeny_9.9.9'");
  });
});
