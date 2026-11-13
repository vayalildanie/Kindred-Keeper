import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blankDocument } from "@/lib/progeny/document";
import { ProgenyError } from "@/lib/progeny/errors";
import { backupFile, buildBackup, exportDocument, restoreBackup } from "@/lib/progeny/export";
import { importCharacter } from "@/lib/progeny/import";
import { createCharacter, listCharacters, loadDocument } from "@/lib/storage/characters";
import { FIXTURES_DIR } from "./fixtures";

const fixture = (name: string, file: string) => readFileSync(path.join(FIXTURES_DIR, name, file), "utf8");

function thrown(fn: () => unknown): ProgenyError {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ProgenyError);
    return e as ProgenyError;
  }
  throw new Error("expected a ProgenyError");
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("exportDocument", () => {
  it("writes the normalized document byte for byte as expected.json (R-D2)", () => {
    const { document } = importCharacter(JSON.parse(fixture("complete-example", "input.json")));
    const { text } = exportDocument(document);
    expect(text).toBe(fixture("complete-example", "expected.json"));
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.endsWith("\n\n")).toBe(false);
  });

  it("is two-space JSON with one trailing newline", () => {
    const doc = blankDocument();
    expect(exportDocument(doc).text).toBe(JSON.stringify(doc, null, 2) + "\n");
  });

  it.each([
    ["Morgan Vale", "morgan-vale.progeny.json"],
    ["  Dr. Jekyll & Mr. Hyde!  ", "dr-jekyll-mr-hyde.progeny.json"],
    ["Zoë", "zoe.progeny.json"],
    ["", "character.progeny.json"],
    ["???", "character.progeny.json"],
  ])("names %j as %j", (name, filename) => {
    expect(exportDocument({ ...blankDocument(), name }).filename).toBe(filename);
  });
});

describe("buildBackup / restoreBackup", () => {
  it("round-trips every readable character as new characters", () => {
    const a = { ...blankDocument(), name: "Ada" };
    const b = importCharacter(JSON.parse(fixture("complete-example", "input.json"))).document;
    createCharacter(a);
    createCharacter(b);
    const unreadable = createCharacter({ ...blankDocument(), name: "Broken" });
    localStorage.setItem(`kk.doc.${unreadable}`, "{not json");

    const backup = buildBackup();
    expect(backup).toMatchObject({ app: "kindredkeeper", type: "backup", version: 1 });
    expect(Number.isNaN(Date.parse(backup.exportedAt))).toBe(false);
    expect(backup.characters).toEqual([a, b]);

    localStorage.clear();
    const restored = JSON.parse(JSON.stringify(backup)) as unknown;
    expect(restoreBackup(restored)).toBe(2);
    const list = listCharacters();
    expect(list.map((c) => c.name)).toEqual(["Ada", "Morgan Vale"]);
    expect(list.map((c) => loadDocument(c.id))).toEqual([a, b]);
  });

  it("adds restored characters alongside existing ones with new ids", () => {
    const id = createCharacter({ ...blankDocument(), name: "Ada" });
    const backup = buildBackup();
    expect(restoreBackup(backup)).toBe(1);
    const list = listCharacters();
    expect(list).toHaveLength(2);
    expect(list[1].id).not.toBe(id);
    expect(list[1].name).toBe("Ada");
  });

  it.each([
    ["{}", {}],
    ["null", null],
    ["an array", []],
    ["a character", { version: "progeny_1.0.2", name: "Not a backup" }],
    ["another app", { app: "sanguinesheet", type: "backup", version: 1, characters: [] }],
    ["wrong type", { app: "kindredkeeper", type: "character", version: 1, characters: [] }],
    ["non-array characters", { app: "kindredkeeper", type: "backup", version: 1, characters: {} }],
  ])("rejects %s with a clear message and changes nothing", (_, raw) => {
    createCharacter({ ...blankDocument(), name: "Ada" });
    const before = localStorage.getItem("kk.characters");
    expect(thrown(() => restoreBackup(raw)).message).toBe("Not a KindredKeeper backup file");
    expect(localStorage.getItem("kk.characters")).toBe(before);
  });

  it("rejects an unknown backup version", () => {
    const err = thrown(() => restoreBackup({ app: "kindredkeeper", type: "backup", version: 2, characters: [] }));
    expect(err.message).toBe("Unsupported backup version 2");
  });

  it("imports none when one character fails, naming its index and path", () => {
    createCharacter({ ...blankDocument(), name: "Ada" });
    const before = localStorage.getItem("kk.characters");
    const keys = Object.keys(localStorage).sort();
    const bad = JSON.parse(fixture("err-rating-string", "input.json")) as unknown;
    const raw = {
      app: "kindredkeeper",
      type: "backup",
      version: 1,
      characters: [{ ...blankDocument(), name: "Fine" }, bad],
    };
    const err = thrown(() => restoreBackup(raw));
    expect(err.message).toMatch(/^Character 2 \(index 1\) could not be imported: /);
    expect(err.message).toContain("Nothing was restored.");
    expect(err.path).toBe("characters.1.skills.occult");
    expect(localStorage.getItem("kk.characters")).toBe(before);
    expect(Object.keys(localStorage).sort()).toEqual(keys);
  });

  it("rolls back characters already written when storage fails part way", () => {
    const backup = {
      app: "kindredkeeper",
      type: "backup",
      version: 1,
      characters: [blankDocument(), blankDocument()],
    };
    const setItem = Storage.prototype.setItem;
    let writes = 0;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, v: string) {
      // First character: doc + index. Second character's doc write fails.
      writes += 1;
      if (writes === 3) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, k, v);
    });
    expect(thrown(() => restoreBackup(backup)).message).toBe(
      "Could not save character (quota). Nothing was restored.",
    );
    vi.restoreAllMocks();
    expect(listCharacters()).toEqual([]);
    expect(Object.keys(localStorage).filter((k) => k.startsWith("kk.doc."))).toEqual([]);
  });
});

describe("backupFile", () => {
  it("names the file by the local date and writes two-space JSON with a trailing newline", () => {
    const backup = buildBackup();
    const file = backupFile(backup, new Date(2026, 0, 5, 23, 59));
    expect(file.filename).toBe("kindredkeeper-backup-2026-01-05.json");
    expect(file.text).toBe(JSON.stringify(backup, null, 2) + "\n");
  });
});
