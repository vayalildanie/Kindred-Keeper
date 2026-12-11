import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { DISCIPLINES } from "@/lib/sheet/names";
import { readSheet } from "@/lib/sheet/read";

const ROOT = join(__dirname, "../../../schema/sheet-fixtures");
const cases = existsSync(ROOT) ? readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
const file = (c: string, f: string) => join(ROOT, c, f);

describe("shared YAML fixtures", () => {
  test("all 25 cases are present", () => expect(cases).toHaveLength(25));

  test.each(cases.filter((c) => !c.endsWith("-version") && !["err-missing-discipline", "err-short-form", "err-no-dots"].includes(c)))("%s is written in the expected format", (c) => {
    const t = readFileSync(file(c, "input.yaml"), "utf8").replace(/^\uFEFF/, "");
    const expected = c === "story-109" ? "1\\.09" : "1\\.05";
    expect(t).toMatch(new RegExp(`^sheet\\s*: ${expected}\\r?$`, "im"));
    if (existsSync(file(c, "error.txt"))) return;
    if (c === "odd-spelling") {
      const r = readSheet(t);
      expect(r.ok && DISCIPLINES.every((k) => r.sheet.disciplines.some((d) => d.key === k))).toBe(true);
      return;
    }
    for (const k of DISCIPLINES) expect(t, k).toMatch(new RegExp(`^  ${k}:[^\\n]*\\r?\\n    dots: `, "m"));
  });

  test.each(cases)("%s", (c) => {
    const r = readSheet(readFileSync(file(c, "input.yaml"), "utf8"));
    if (existsSync(file(c, "error.txt"))) {
      const [first, ...rest] = readFileSync(file(c, "error.txt"), "utf8").split("\n");
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.error.line).toBe(first === "line: null" ? null : Number(first.replace("line: ", "")));
      expect(r.error.message).toContain(rest.join("\n").trim());
      return;
    }
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(JSON.parse(JSON.stringify(r.sheet))).toEqual(JSON.parse(readFileSync(file(c, "expected.json"), "utf8")));
    expect(r.warnings.map(({ code, path, line }) => ({ code, path, line }))).toEqual(JSON.parse(readFileSync(file(c, "warnings.json"), "utf8")));
  });
});
