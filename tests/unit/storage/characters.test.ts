import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  StorageError,
  createCharacter,
  getActiveId,
  getLocked,
  listCharacters,
  loadDocument,
  removeCharacter,
  saveDocument,
  setActiveId,
  setLocked,
} from "@/lib/storage/characters";
import { blankDocument } from "@/lib/progeny/document";

const realDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage");

function quotaError(): Error {
  return new DOMException("full", "QuotaExceededError");
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  if (realDescriptor) Object.defineProperty(window, "localStorage", realDescriptor);
});

describe("character storage", () => {
  it("round-trips create / save / load", () => {
    const doc = { ...blankDocument(), name: "Alice" };
    const id = createCharacter(doc);
    expect(loadDocument(id)?.name).toBe("Alice");
    const next = { ...doc, name: "Alicia" };
    expect(saveDocument(id, next)).toEqual({ ok: true });
    expect(loadDocument(id)?.name).toBe("Alicia");
  });

  it("defaults to a blank document", () => {
    const id = createCharacter();
    expect(loadDocument(id)).not.toBeNull();
    expect(listCharacters()).toHaveLength(1);
  });

  it("keeps the index name in sync on save", () => {
    const id = createCharacter({ ...blankDocument(), name: "A" });
    saveDocument(id, { ...blankDocument(), name: "B" });
    expect(listCharacters()).toEqual([{ id, name: "B", readable: true }]);
  });

  it("marks a corrupt document unreadable while others still load", () => {
    const good = createCharacter({ ...blankDocument(), name: "Good" });
    const bad = createCharacter({ ...blankDocument(), name: "Bad" });
    localStorage.setItem(`kk.doc.${bad}`, "{not json");
    const list = listCharacters();
    expect(list.find((c) => c.id === bad)?.readable).toBe(false);
    expect(list.find((c) => c.id === good)?.readable).toBe(true);
    expect(loadDocument(bad)).toBeNull();
    expect(loadDocument(good)).not.toBeNull();
  });

  it("treats a missing or invalid document as unreadable", () => {
    const id = createCharacter();
    localStorage.setItem(`kk.doc.${id}`, JSON.stringify([1, 2]));
    expect(loadDocument(id)).toBeNull();
    localStorage.removeItem(`kk.doc.${id}`);
    expect(loadDocument(id)).toBeNull();
    expect(listCharacters()[0].readable).toBe(false);
  });

  it("treats a corrupt index as empty and skips malformed entries", () => {
    localStorage.setItem("kk.characters", "{oops");
    expect(listCharacters()).toEqual([]);
    localStorage.setItem("kk.characters", JSON.stringify({ id: "x", name: "y" }));
    expect(listCharacters()).toEqual([]);
    localStorage.setItem(
      "kk.characters",
      JSON.stringify([{ id: 1, name: "n" }, null, { id: "ok", name: "Ok" }]),
    );
    expect(listCharacters()).toEqual([{ id: "ok", name: "Ok", readable: false }]);
  });

  it("returns quota when setItem throws QuotaExceededError", () => {
    const id = createCharacter();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    expect(saveDocument(id, blankDocument())).toEqual({ ok: false, reason: "quota" });
  });

  it("returns unavailable for other write failures", () => {
    const id = createCharacter();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("nope");
    });
    expect(saveDocument(id, blankDocument())).toEqual({ ok: false, reason: "unavailable" });
  });

  it("createCharacter throws StorageError with a reason when the save fails", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    try {
      createCharacter();
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(StorageError);
      expect((e as StorageError).reason).toBe("quota");
    }
  });

  it("never throws when the localStorage getter throws", () => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
      configurable: true,
    });
    expect(listCharacters()).toEqual([]);
    expect(loadDocument("x")).toBeNull();
    expect(saveDocument("x", blankDocument())).toEqual({ ok: false, reason: "unavailable" });
    expect(getActiveId()).toBeNull();
    expect(getLocked()).toBe(false);
    expect(() => {
      setActiveId("x");
      setLocked(true);
      removeCharacter("x");
    }).not.toThrow();
    expect(() => createCharacter()).toThrow(StorageError);
  });

  it("removeCharacter clears doc, roll log, index entry and active pointer", () => {
    const a = createCharacter();
    const b = createCharacter();
    localStorage.setItem(`kk.rolllog.${a}`, "[]");
    setActiveId(a);
    removeCharacter(a);
    expect(localStorage.getItem(`kk.doc.${a}`)).toBeNull();
    expect(localStorage.getItem(`kk.rolllog.${a}`)).toBeNull();
    expect(localStorage.getItem("kk.active")).toBeNull();
    expect(listCharacters().map((c) => c.id)).toEqual([b]);
  });

  it("removeCharacter leaves a different active id alone", () => {
    const a = createCharacter();
    const b = createCharacter();
    setActiveId(b);
    removeCharacter(a);
    expect(getActiveId()).toBe(b);
  });

  it("getActiveId only returns ids present in the index", () => {
    const a = createCharacter();
    setActiveId(a);
    expect(getActiveId()).toBe(a);
    localStorage.setItem("kk.active", "ghost");
    expect(getActiveId()).toBeNull();
  });

  it("locked is true only for '1'", () => {
    expect(getLocked()).toBe(false);
    setLocked(true);
    expect(localStorage.getItem("kk.locked")).toBe("1");
    expect(getLocked()).toBe(true);
    setLocked(false);
    expect(localStorage.getItem("kk.locked")).toBe("0");
    expect(getLocked()).toBe(false);
    localStorage.setItem("kk.locked", "true");
    expect(getLocked()).toBe(false);
  });
});
