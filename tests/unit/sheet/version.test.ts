import { describe, expect, test } from "vitest";
import { setNotes, setStoryText, setTracked } from "@/lib/sheet/edit";
import { readSheet } from "@/lib/sheet/read";
import { compareVersion, isOldFormat, parseVersion } from "@/lib/sheet/version";
import { sheetText } from "./open";

const withVersion = (v: string) => sheetText().replace("sheet: 1.05", `sheet: ${v}`);

describe("the sheet: version line", () => {
  test("parseVersion", () => {
    expect(parseVersion("1.04")).toEqual([1, 4]);
    expect(parseVersion('"1.04"')).toEqual([1, 4]);
    expect(parseVersion("'1.04'")).toEqual([1, 4]);
    expect(parseVersion("1.4")).toEqual([1, 4]);
    expect(parseVersion("1.10")).toEqual([1, 10]);
    expect(parseVersion("kindredkeeper/1")).toBeNull();
    expect(parseVersion("")).toBeNull();
  });
  test("1.10 is newer than 1.4", () => expect(compareVersion([1, 10], [1, 4])).toBeGreaterThan(0));
  test("missing line", () => {
    const r = readSheet("name: Ana\nclan: Brujah\n");
    expect(!r.ok && r.error).toEqual({ message: "The file needs a first line saying which version it's for: sheet: 2.0. Start from the template.", line: null });
  });
  test("kindredkeeper/1 is old, with the template message", () => {
    expect(!readSheet(withVersion("kindredkeeper/1")).ok && (readSheet(withVersion("kindredkeeper/1")) as { error: unknown }).error).toEqual({
      message: "This file is from an older KindredKeeper and doesn't open any more. Copy your character into the new template.",
      line: 1,
    });
  });
  test("1.03 and 1.04 are refused, naming both versions", () => {
    for (const v of ["1.03", "1.04"]) {
      expect(!readSheet(withVersion(v)).ok && (readSheet(withVersion(v)) as { error: unknown }).error).toEqual({
        message: `This file is \`sheet: ${v}\`; this version of KindredKeeper opens \`sheet: 2.0\`.`,
        line: 1,
      });
    }
  });
  test("1.05, 1.06, 1.07, 1.08, 1.09, 1.10, 1.11, 1.12, 1.13, 1.14 and 2.0 open", () => {
    expect(readSheet(withVersion("1.05")).ok).toBe(true);
    expect(readSheet(withVersion("1.06")).ok).toBe(true);
    expect(readSheet(withVersion("1.07")).ok).toBe(true);
    expect(readSheet(withVersion("1.08")).ok).toBe(true);
    expect(readSheet(withVersion("1.09")).ok).toBe(true);
    expect(readSheet(withVersion("1.10")).ok).toBe(true);
    expect(readSheet(withVersion("1.11")).ok).toBe(true);
    expect(readSheet(withVersion("1.12")).ok).toBe(true);
    expect(readSheet(withVersion("1.13")).ok).toBe(true);
    expect(readSheet(withVersion("1.14")).ok).toBe(true);
    expect(readSheet(withVersion("2.0")).ok).toBe(true);
  });
  test.each(["1.10", "2.0"])("saving a change keeps %s as written, never 1.1 (which reads as version 1.01) or 2", (version) => {
    let text = withVersion(version);
    text = setTracked(text, "hunger", 3);
    text = setStoryText(text, "concept", "Night nurse");
    text = setNotes(text, "First night.");
    expect(text.startsWith(`sheet: ${version}\n`)).toBe(true);
    expect(readSheet(text).ok).toBe(true);
  });
  test("newer than the app", () => {
    const r = readSheet(withVersion("2.1"));
    expect(!r.ok && r.error.message).toBe("This file is for KindredKeeper 2.1, newer than this app (2.0). Reload the app to update, then try again.");
  });
  test("banana is invalid and gets the needs-a-line message, line 1", () => {
    const r = readSheet(withVersion("banana"));
    expect(!r.ok && r.error.line).toBe(1);
    expect(!r.ok && r.error.message).toMatch(/^The file needs a first line/);
  });
  test("trailing comment, quotes, BOM and CRLF all open", () => {
    const crlf = (t: string) => t.replace(/\n/g, "\r\n");
    for (const t of [withVersion("1.05  # from the template"), withVersion('"1.05"'), "\uFEFF" + crlf(sheetText()), crlf(withVersion("1.05  # comment"))]) {
      expect(readSheet(t).ok).toBe(true);
    }
  });
  test("the sheet key is forgiving like every other key: Sheet: and sheet : open (final review I1)", () => {
    expect(readSheet(sheetText().replace("sheet: 1.05", "Sheet: 1.05")).ok).toBe(true);
    expect(readSheet(sheetText().replace("sheet: 1.05", "sheet : 1.05")).ok).toBe(true);
    expect(isOldFormat(sheetText().replace("sheet: 1.05", "SHEET: 1.05"))).toBe(false);
  });
  test("isOldFormat", () => {
    expect(isOldFormat("name: A\nclan: B\n")).toBe(true);
    expect(isOldFormat("sheet: kindredkeeper/1\nname: A\n")).toBe(true);
    expect(isOldFormat(sheetText())).toBe(false);
    expect(isOldFormat(withVersion("1.14"))).toBe(false);
    expect(isOldFormat(withVersion("2.0"))).toBe(false);
  });
});
