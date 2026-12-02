import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerRenamed, exportFile, importText } from "@/lib/storage/import-file";
import { listSheets, loadText } from "@/lib/storage/sheets";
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

describe("exportFile", () => {
  it("names the file after the character and keeps the text", () => {
    const text = withId("Marguerite Vale");
    expect(exportFile(text, "Marguerite Vale")).toEqual({ filename: "marguerite-vale.yaml", text });
    expect(exportFile(text, "  ").filename).toBe("character.yaml");
    expect(exportFile(text, "Zoë & Co.").filename).toBe("zo-co.yaml");
  });
});
