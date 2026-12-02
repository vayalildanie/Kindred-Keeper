import { describe, expect, test } from "vitest";
import { ensureId } from "@/lib/sheet/edit";
import { asNewCopy, matchImport, type StoredRef } from "@/lib/sheet/match";
import { readSheet } from "@/lib/sheet/read";
import { isValidId } from "@/lib/sheet/read-tracking";
import { as104 } from "./open";

const sheetOf = (t: string) => {
  const r = readSheet(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
};
const stored: StoredRef[] = [{ storageKey: "kk.sheet.1", id: "kk-aaaaaa", name: "Ana" }];

describe("matchImport (option B)", () => {
  test("no id: a new character", () => {
    expect(matchImport(sheetOf(as104("name: Ana\nclan: Brujah\n")), stored)).toEqual({ kind: "new" });
  });
  test("same id and same name: replace silently", () => {
    expect(matchImport(sheetOf(as104("name: ' Ana '\nclan: Brujah\ntracking:\n  id: kk-aaaaaa\n")), stored)).toEqual({ kind: "replace", storageKey: "kk.sheet.1" });
  });
  test("same id, different name: ask", () => {
    expect(matchImport(sheetOf(as104("name: Anabel\nclan: Brujah\ntracking:\n  id: kk-aaaaaa\n")), stored)).toEqual({
      kind: "ask-renamed", storageKey: "kk.sheet.1", oldName: "Ana",
    });
  });
  test("unknown id: a new character that keeps its id", () => {
    const text = as104("name: Bo\nclan: Brujah\ntracking:\n  id: kk-bbbbbb\n");
    expect(matchImport(sheetOf(text), stored)).toEqual({ kind: "new" });
    expect(ensureId(text).id).toBe("kk-bbbbbb");
  });
  test("asNewCopy writes a fresh valid id", () => {
    const out = asNewCopy(as104("name: Anabel\nclan: Brujah\ntracking:\n  id: kk-aaaaaa   # keep\n"));
    const id = sheetOf(out).tracking.id;
    expect(id).not.toBe("kk-aaaaaa");
    expect(isValidId(id)).toBe(true);
    expect(out).toContain("   # keep\n");
  });
});
