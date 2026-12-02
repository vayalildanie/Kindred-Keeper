import { describe, expect, test } from "vitest";
import { readSheet } from "@/lib/sheet/read";
import { as104 } from "./open";

const bad = (t: string) => {
  const r = readSheet(t);
  if (r.ok) throw new Error("opened");
  return r.error;
};

// Broken YAML, a duplicate key and a root that isn't a map stop the file before the sheet: line is checked, so those
// cases keep their short texts; everything that gets further is a 1.04 text.
describe("readSheet: opening", () => {
  test("minimal file opens", () => {
    const r = readSheet(as104("name: Ana\nclan: Brujah\n"));
    expect(r.ok).toBe(true);
    expect(r.ok && r.sheet.clan).toEqual({ label: "Brujah", key: "brujah", kind: "clan" });
    expect(r.ok && r.warnings).toEqual([]);
  });
  test("missing name", () => expect(bad(as104("clan: Brujah\n")).message).toMatch(/name/i));
  test("empty clan gives its line", () => {
    const e = bad(as104("name: Ana\nclan:\n"));
    expect(e.message).toMatch(/clan/i);
    expect(e.line).toBe(3);
  });
  test("duplicate key gives its line", () => expect(bad("name: Ana\nclan: Brujah\nname: Bo\n").line).toBe(3));
  test("two spellings of the same stat count as a duplicate", () => {
    const e = bad("name: Ana\nclan: Brujah\nskills:\n  Animal Ken: 2\n  animal_ken: 3\n");
    expect(e.line).toBe(5);
    expect(e.message).toMatch(/animal_ken/);
  });
  test("same spelling folded at the top level too", () => expect(bad("name: Ana\nclan: Brujah\nClan: Gangrel\n").line).toBe(3));
  test("free-text names (merits) are not folded", () => {
    expect(readSheet(as104("name: Ana\nclan: Brujah\nmerits:\n  Beautiful: 1\n  beautiful: 1\n")).ok).toBe(true);
  });
  test("tab indentation is a readable error, not a throw", () => {
    expect(bad("name: Ana\nclan: Brujah\nattributes:\n\tstrength: 2\n").line).toBe(4);
  });
  test("colon inside an unquoted merit name", () => {
    expect(bad("name: Ana\nclan: Brujah\nmerits:\n  Contacts: Criminal: 3\n").line).toBe(4);
  });
  test("root that is a list", () => expect(bad("- a\n- b\n").message).toMatch(/name/i));
  test("empty file", () => expect(bad("").message).toMatch(/name/i));
  test("YAML 1.2: no stays text", () => {
    const r = readSheet(as104("name: no\nclan: Brujah\n"));
    expect(r.ok && r.sheet.name).toBe("no");
  });
  test("a leading BOM is ignored", () => expect(readSheet("﻿" + as104("name: A\nclan: Brujah\n")).ok).toBe(true));
  test("unknown clan opens with a warning", () => {
    const r = readSheet(as104("name: A\nclan: Salubri Antitribu\n"));
    expect(r.ok && r.sheet.clan.kind).toBe("custom");
    expect(r.ok && r.warnings.map((w) => [w.code, w.line])).toEqual([["unknown-clan", 3]]);
  });
});
