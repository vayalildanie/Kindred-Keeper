import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  StorageError,
  clearLegacy,
  createSheet,
  getActiveKey,
  getLocked,
  legacyEntries,
  listSheets,
  oldFormatSheets,
  removeOldFormatSheets,
  loadText,
  removeSheet,
  saveText,
  setActiveKey,
  setLocked,
} from "@/lib/storage/sheets";
import { as104 } from "../sheet/open";

/** Stores a pre-1.04 character the way 1.03 saved it: text and an index entry. */
function seedOld(name: string, key = "kk.sheet.old-1") {
  localStorage.setItem(key, `sheet: kindredkeeper/1\nname: ${name}\nclan: Brujah\n`);
  const index = JSON.parse(localStorage.getItem("kk.sheet.index") ?? "[]");
  index.push({ storageKey: key, id: "kk-111111", name });
  localStorage.setItem("kk.sheet.index", JSON.stringify(index));
}

const quotaError = () => new DOMException("full", "QuotaExceededError");
const ANA = as104("# my vampire\nname: Ana\nclan: Brujah\n");

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("YAML sheet storage", () => {
  it("creates a sheet with an id and keeps the writer's text", () => {
    const key = createSheet(ANA);
    expect(key).toMatch(/^kk\.sheet\.[0-9a-f-]{36}$/);
    const text = loadText(key)!;
    expect(text.startsWith(ANA)).toBe(true);
    expect(text).toMatch(/\n {2}id: kk-[0-9a-f]{6}\n$/);
    expect(listSheets()).toEqual([{ storageKey: key, id: expect.stringMatching(/^kk-/), name: "Ana", readable: true }]);
  });

  it("keeps an id the file already has", () => {
    const key = createSheet(ANA + "tracking:\n  id: kk-abcdef\n");
    expect(listSheets()[0]).toMatchObject({ storageKey: key, id: "kk-abcdef" });
  });

  it("updates the index name on save", () => {
    const key = createSheet(ANA);
    const renamed = loadText(key)!.replace("name: Ana", "name: Anabel");
    expect(saveText(key, renamed)).toEqual({ ok: true });
    expect(listSheets()[0].name).toBe("Anabel");
    expect(loadText(key)).toBe(renamed);
  });

  it("refuses to store text that does not open", () => {
    const key = createSheet(ANA);
    expect(() => saveText(key, "name: A\n")).toThrow(/does not open/);
    expect(() => createSheet("clan: B\n")).toThrow(/does not open/);
  });

  it("characters saved before 1.04 are left out of the list, offered, then removed", () => {
    const now = createSheet(ANA);
    seedOld("Old Ana");
    expect(listSheets().map((s) => s.name)).toEqual(["Ana"]);
    expect(oldFormatSheets()).toEqual([{ storageKey: "kk.sheet.old-1", name: "Old Ana", text: "sheet: kindredkeeper/1\nname: Old Ana\nclan: Brujah\n" }]);
    removeOldFormatSheets();
    expect(localStorage.getItem("kk.sheet.old-1")).toBeNull();
    expect(JSON.parse(localStorage.getItem("kk.sheet.index")!).map((e: { storageKey: string }) => e.storageKey)).toEqual([now]);
    expect(oldFormatSheets()).toEqual([]);
  });

  it("marks unreadable stored text", () => {
    const key = createSheet(ANA);
    localStorage.setItem(key, "sheet: 1.04\nname: [");
    expect(listSheets()[0].readable).toBe(false);
  });

  it("reports a full store and leaves nothing half-written", () => {
    const key = createSheet(ANA);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    expect(saveText(key, loadText(key)!.replace("Ana", "Bo"))).toEqual({ ok: false, reason: "quota" });
    let err: unknown;
    try {
      createSheet(as104("name: C\nclan: B\n"));
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(StorageError);
    expect((err as StorageError).reason).toBe("quota");
    vi.restoreAllMocks();
    expect(listSheets()).toHaveLength(1);
    expect(Object.keys(localStorage).filter((k) => k.startsWith("kk.sheet.") && k !== "kk.sheet.index")).toHaveLength(1);
  });

  it("active key: set, get, cleared on remove", () => {
    const a = createSheet(ANA);
    const b = createSheet(as104("name: Bo\nclan: Gangrel\n"));
    setActiveKey(b);
    expect(getActiveKey()).toBe(b);
    removeSheet(b);
    expect(getActiveKey()).toBeNull();
    expect(listSheets().map((s) => s.storageKey)).toEqual([a]);
    expect(loadText(b)).toBeNull();
  });

  it("active key not in the index reads as null", () => {
    localStorage.setItem("kk.sheet.active", "kk.sheet.gone");
    expect(getActiveKey()).toBeNull();
  });

  it("lock uses kk.locked as before", () => {
    setLocked(true);
    expect(localStorage.getItem("kk.locked")).toBe("1");
    expect(getLocked()).toBe(true);
  });

  it("finds and clears legacy Progeny data, leaving new keys", () => {
    localStorage.setItem("kk.characters", JSON.stringify([{ id: "x", name: "Old Ana" }]));
    localStorage.setItem("kk.doc.x", '{"name":"Old Ana"}');
    localStorage.setItem("kk.doc.y", "{}");
    localStorage.setItem("kk.active", "x");
    localStorage.setItem("kk.rolllog.x", "[]");
    const key = createSheet(ANA);
    setLocked(true);
    expect(legacyEntries()).toEqual([
      { key: "kk.doc.x", name: "Old Ana", json: '{"name":"Old Ana"}' },
      { key: "kk.doc.y", name: "Unnamed", json: "{}" },
    ]);
    clearLegacy();
    expect(legacyEntries()).toEqual([]);
    expect(Object.keys(localStorage).sort()).toEqual(["kk.locked", "kk.sheet.index", key].sort());
  });

  it("without localStorage everything is empty or unavailable", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(listSheets()).toEqual([]);
    expect(getActiveKey()).toBeNull();
    expect(legacyEntries()).toEqual([]);
    expect(() => createSheet(ANA)).toThrow(StorageError);
  });
});
