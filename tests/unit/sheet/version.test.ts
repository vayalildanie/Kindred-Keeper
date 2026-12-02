import { describe, expect, test } from "vitest";
import { readSheet } from "@/lib/sheet/read";
import { compareVersion, isOldFormat, parseVersion } from "@/lib/sheet/version";
import { sheetText } from "./open";

const withVersion = (v: string) => sheetText().replace("sheet: 1.04", `sheet: ${v}`);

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
    expect(!r.ok && r.error).toEqual({ message: "The file needs a first line saying which version it's for: sheet: 1.04. Start from the template.", line: null });
  });
  test("kindredkeeper/1 and 1.03 are old", () => {
    for (const v of ["kindredkeeper/1", "1.03"]) {
      expect(!readSheet(withVersion(v)).ok && (readSheet(withVersion(v)) as { error: unknown }).error).toEqual({
        message: "This file is from an older KindredKeeper and doesn't open any more. Copy your character into the new template.",
        line: 1,
      });
    }
  });
  test("newer than the app", () => {
    const r = readSheet(withVersion("1.10"));
    expect(!r.ok && r.error.message).toBe("This file is for KindredKeeper 1.10, newer than this app (1.04). Reload the app to update, then try again.");
  });
  test("banana is invalid and gets the needs-a-line message, line 1", () => {
    const r = readSheet(withVersion("banana"));
    expect(!r.ok && r.error.line).toBe(1);
    expect(!r.ok && r.error.message).toMatch(/^The file needs a first line/);
  });
  test("trailing comment, quotes, BOM and CRLF all open", () => {
    const crlf = (t: string) => t.replace(/\n/g, "\r\n");
    for (const t of [withVersion("1.04  # from the template"), withVersion('"1.04"'), "\uFEFF" + crlf(sheetText()), crlf(withVersion("1.04  # comment"))]) {
      expect(readSheet(t).ok).toBe(true);
    }
  });
  test("the sheet key is forgiving like every other key: Sheet: and sheet : open (final review I1)", () => {
    expect(readSheet(sheetText().replace("sheet: 1.04", "Sheet: 1.04")).ok).toBe(true);
    expect(readSheet(sheetText().replace("sheet: 1.04", "sheet : 1.04")).ok).toBe(true);
    expect(isOldFormat(sheetText().replace("sheet: 1.04", "SHEET: 1.04"))).toBe(false);
  });
  test("isOldFormat", () => {
    expect(isOldFormat("name: A\nclan: B\n")).toBe(true);
    expect(isOldFormat("sheet: kindredkeeper/1\nname: A\n")).toBe(true);
    expect(isOldFormat(sheetText())).toBe(false);
    expect(isOldFormat(withVersion("1.10"))).toBe(false);
  });
});
