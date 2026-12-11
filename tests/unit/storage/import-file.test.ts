import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerRenamed, exportFile, importText } from "@/lib/storage/import-file";
import { listSheets, loadText } from "@/lib/storage/sheets";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, type SavedReceipt } from "@/lib/sheet/receipts";
import { as104 } from "../sheet/open";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const withId = (name: string, id = "kk-aaaaaa") => as104(`name: ${name}   # hi\nclan: Brujah\ntracking:\n  id: ${id}\n`);

describe("importText", () => {
  it("a file that does not open stores nothing and gives the line", () => {
    const r = importText("name: A\nclan: B\nskills:\n\tbrawl: 2\n");
    expect(r).toMatchObject({ kind: "error", line: 4 });
    expect(listSheets()).toEqual([]);
  });

  it("a new file is stored, with its warnings", () => {
    const r = importText(as104("name: A\nclan: Brujah\nskills:\n  hacking: 2\n"));
    expect(r).toMatchObject({ kind: "stored", replaced: false });
    expect(r.kind === "stored" && r.warnings.map((w) => w.code)).toEqual(["unknown-skill"]);
    expect(listSheets()).toHaveLength(1);
  });

  it("same id and name replaces silently, text exactly as imported", () => {
    const first = importText(withId("Ana"));
    const again = withId("Ana") + "concept: changed\n";
    const r = importText(again);
    expect(r).toMatchObject({ kind: "stored", replaced: true });
    expect(r.kind === "stored" && first.kind === "stored" && r.storageKey).toBe(first.kind === "stored" && first.storageKey);
    expect(listSheets()).toHaveLength(1);
    expect(loadText(listSheets()[0].storageKey)).toBe(again);
  });

  it("same id, new name: asks, and either answer works", () => {
    importText(withId("Ana"));
    const r = importText(withId("Anabel"));
    expect(r).toMatchObject({ kind: "ask-renamed", oldName: "Ana", newName: "Anabel" });
    if (r.kind !== "ask-renamed") return;
    expect(answerRenamed(r, "renamed")).toMatchObject({ kind: "stored", replaced: true });
    expect(listSheets().map((s) => s.name)).toEqual(["Anabel"]);

    const r2 = importText(withId("Copy"));
    if (r2.kind !== "ask-renamed") throw new Error("expected ask");
    expect(answerRenamed(r2, "new")).toMatchObject({ kind: "stored", replaced: false });
    const ids = listSheets().map((s) => s.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it("same name, different id: a second character (Review Focus 2)", () => {
    importText(withId("Ana", "kk-aaaaaa"));
    expect(importText(withId("Ana", "kk-bbbbbb"))).toMatchObject({ kind: "stored", replaced: false });
    expect(listSheets().map((s) => s.id)).toEqual(["kk-aaaaaa", "kk-bbbbbb"]);
  });

  it("a full store is an error, not a throw", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(importText(withId("Ana"))).toEqual({ kind: "error", message: "Couldn't save: storage is full", line: null });
  });
});

const ON = { includeReceipts: true };
const tap: SavedReceipt = { no: 1, time: "2026-12-07T20:00:00Z", kind: "tap", input: "Hunger 1 → 2", result: "Hunger 1 → 2", changes: { hunger: [1, 2] } };
const edit: SavedReceipt = { no: 2, time: "2026-12-07T20:01:00Z", kind: "edit", input: "editing", result: "Strength 1 → 2", changes: { "attributes.strength": [1, 2] }, open: true };
const withReceipts = (name = "Ana") => writeReceipts(withId(name), [tap, edit]);
const receiptsIn = (text: string) => {
  const r = readSheet(text);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.receipts;
};

describe("exportFile", () => {
  it("names the file after the character and keeps the text", () => {
    const text = withId("Marguerite Vale");
    expect(exportFile(text, "Marguerite Vale", ON)).toEqual({ filename: "marguerite-vale.yaml", text });
    expect(exportFile(text, "  ", ON).filename).toBe("character.yaml");
    expect(exportFile(text, "Zoë & Co.", ON).filename).toBe("zo-co.yaml");
  });

  it("closes an open receipt and keeps the rest (1.05)", () => {
    const out = receiptsIn(exportFile(withReceipts(), "Ana", ON).text);
    expect(out.map((r) => r.no)).toEqual([1, 2]);
    expect(out.some((r) => r.open)).toBe(false);
  });

  it("without receipts there is no receipts section (1.05)", () => {
    expect(exportFile(withReceipts(), "Ana", { includeReceipts: false }).text).not.toMatch(/^receipts:/m);
  });
});

describe("importText and receipts (1.05)", () => {
  it("closes open receipts in what it stores", () => {
    const r = importText(withReceipts());
    if (r.kind !== "stored") throw new Error(r.kind);
    expect(receiptsIn(loadText(r.storageKey)!).map((x) => [x.no, x.open])).toEqual([[1, undefined], [2, undefined]]);
  });

  it("a renamed import closes them too", () => {
    importText(withId("Ana"));
    const r = importText(withReceipts("Bea"));
    if (r.kind !== "ask-renamed") throw new Error(r.kind);
    const done = answerRenamed(r, "renamed");
    if (done.kind !== "stored") throw new Error(done.kind);
    expect(receiptsIn(loadText(done.storageKey)!).some((x) => x.open)).toBe(false);
  });

  it("preserves multiline notes through export and re-import with and without receipts", () => {
    const withNotes = withReceipts().replace("tracking:", "notes: |+\n  Line 1\n\n  Line 3\n\ntracking:");
    for (const includeReceipts of [true, false]) {
      const exported = exportFile(withNotes, "Ana", { includeReceipts }).text;
      const imported = importText(exported);
      const key = imported.kind === "stored" ? imported.storageKey : imported.kind === "ask-renamed" ? (() => {
        const d = answerRenamed(imported, "renamed");
        if (d.kind !== "stored") throw new Error(d.kind);
        return d.storageKey;
      })() : (() => { throw new Error(imported.kind); })();
      const r = readSheet(loadText(key)!);
      expect(r.ok && r.sheet.notes).toBe("Line 1\n\nLine 3\n\n");
    }
  });
});
