/** Character files and whole-app backups: what the Characters menu downloads and restores. */
import { createCharacter, listCharacters, loadDocument, removeCharacter, StorageError } from "@/lib/storage/characters";
import { ProgenyError } from "./errors";
import { importCharacter } from "./import";
import type { ProgenyDocument } from "./types.generated";

export interface ExportedFile {
  filename: string;
  text: string;
}

export interface Backup {
  app: "kindredkeeper";
  type: "backup";
  version: 1;
  exportedAt: string;
  characters: ProgenyDocument[];
}

const NOT_A_BACKUP = "Not a KindredKeeper backup file";

/** Lowercase ASCII; accents dropped; every run of other characters becomes one "-"; no leading/trailing "-". */
function slug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toText(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n";
}

/** The Progeny file for one character (R-D2: byte-identical to the normalized fixture output). */
export function exportDocument(doc: ProgenyDocument): ExportedFile {
  return { filename: `${slug(doc.name ?? "") || "character"}.progeny.json`, text: toText(doc) };
}

/** Every readable saved character, in list order. Unreadable characters cannot be typed, so they are left out. */
export function buildBackup(): Backup {
  const characters: ProgenyDocument[] = [];
  for (const c of listCharacters()) {
    const doc = c.readable ? loadDocument(c.id) : null;
    if (doc !== null) characters.push(doc);
  }
  return { app: "kindredkeeper", type: "backup", version: 1, exportedAt: new Date().toISOString(), characters };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The backup file, named by the local date: kindredkeeper-backup-YYYY-MM-DD.json. */
export function backupFile(backup: Backup, now: Date = new Date()): ExportedFile {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return { filename: `kindredkeeper-backup-${date}.json`, text: toText(backup) };
}

function backupCharacters(raw: unknown): unknown[] {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new ProgenyError(NOT_A_BACKUP);
  const { app, type, version, characters } = raw as Record<string, unknown>;
  if (app !== "kindredkeeper" || type !== "backup") throw new ProgenyError(NOT_A_BACKUP);
  if (version !== 1) throw new ProgenyError(`Unsupported backup version ${JSON.stringify(version) ?? "(none)"}`);
  if (!Array.isArray(characters)) throw new ProgenyError(NOT_A_BACKUP);
  return characters as unknown[];
}

/**
 * Adds every character in a backup as a new character (new ids) and returns how many.
 * All or nothing: every character is imported before any is saved, and characters
 * already saved are removed again if storage fails part way. Throws ProgenyError.
 */
export function restoreBackup(raw: unknown): number {
  const docs = backupCharacters(raw).map((item, i) => {
    try {
      return importCharacter(item).document;
    } catch (e) {
      if (!(e instanceof ProgenyError)) throw e;
      throw new ProgenyError(
        `Character ${i + 1} (index ${i}) could not be imported: ${e.message}. Nothing was restored.`,
        e.path ? `characters.${i}.${e.path}` : `characters.${i}`,
      );
    }
  });
  const created: string[] = [];
  try {
    for (const doc of docs) created.push(createCharacter(doc));
  } catch (e) {
    for (const id of created) removeCharacter(id);
    if (e instanceof StorageError) throw new ProgenyError(`${e.message}. Nothing was restored.`);
    throw e;
  }
  return docs.length;
}
