/**
 * Browser storage for character documents (localStorage).
 *
 * Keys: kk.characters (index), kk.doc.<id>, kk.active, kk.locked, kk.rolllog.<id>.
 * Safe to import during server rendering: nothing touches `window` at import time,
 * and without a usable localStorage every function behaves as empty/unavailable.
 */
import { blankDocument } from "@/lib/progeny/document";
import { importCharacter } from "@/lib/progeny/import";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";

const INDEX_KEY = "kk.characters";
const ACTIVE_KEY = "kk.active";
const LOCKED_KEY = "kk.locked";
const docKey = (id: string) => `kk.doc.${id}`;
const rollLogKey = (id: string) => `kk.rolllog.${id}`;

export type StorageFailure = "quota" | "unavailable";
export type SaveResult = { ok: true } | { ok: false; reason: StorageFailure };
export interface CharacterSummary {
  id: string;
  name: string;
  readable: boolean;
}
interface IndexEntry {
  id: string;
  name: string;
}

/** Thrown by createCharacter when the new character could not be persisted. */
export class StorageError extends Error {
  readonly reason: StorageFailure;
  constructor(reason: StorageFailure) {
    super(`Could not save character (${reason})`);
    this.name = "StorageError";
    this.reason = reason;
  }
}

/** The single localStorage accessor; the getter itself can throw (private modes). */
function store(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key: string): string | null {
  try {
    return store()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string): SaveResult {
  const s = store();
  if (!s) return { ok: false, reason: "unavailable" };
  try {
    s.setItem(key, value);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: isQuota(e) ? "quota" : "unavailable" };
  }
}

function remove(key: string): void {
  try {
    store()?.removeItem(key);
  } catch {
    // ignore
  }
}

function isQuota(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  const { name, code } = e as { name?: unknown; code?: unknown };
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || code === 22 || code === 1014;
}

function readIndex(): IndexEntry[] {
  const raw = read(INDEX_KEY);
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const out: IndexEntry[] = [];
  for (const item of parsed as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    const { id, name } = item as { id?: unknown; name?: unknown };
    if (typeof id === "string" && typeof name === "string") out.push({ id, name });
  }
  return out;
}

function writeIndex(entries: IndexEntry[]): SaveResult {
  return write(INDEX_KEY, JSON.stringify(entries));
}

export function loadDocument(id: string): ProgenyDocument | null {
  const raw = read(docKey(id));
  if (raw === null) return null;
  try {
    return importCharacter(JSON.parse(raw)).document;
  } catch {
    return null;
  }
}

export function listCharacters(): CharacterSummary[] {
  return readIndex().map((e) => ({ ...e, readable: loadDocument(e.id) !== null }));
}

export function saveDocument(id: string, doc: ProgenyDocument): SaveResult {
  const saved = write(docKey(id), JSON.stringify(doc));
  if (!saved.ok) return saved;
  const name = doc.name ?? "";
  const index = readIndex();
  const entry = index.find((e) => e.id === id);
  if (entry && entry.name === name) return saved;
  if (entry) entry.name = name;
  else index.push({ id, name });
  return writeIndex(index);
}

/**
 * Creates a character and returns its id. The id is returned only if both the
 * document and the index writes succeeded; otherwise a StorageError carrying
 * the reason is thrown (callers surface it to the user).
 */
export function createCharacter(doc: ProgenyDocument = blankDocument()): string {
  const id = crypto.randomUUID();
  const saved = saveDocument(id, doc);
  if (!saved.ok) {
    remove(docKey(id));
    throw new StorageError(saved.reason);
  }
  return id;
}

export function removeCharacter(id: string): void {
  remove(docKey(id));
  remove(rollLogKey(id));
  const index = readIndex();
  if (index.some((e) => e.id === id)) writeIndex(index.filter((e) => e.id !== id));
  if (read(ACTIVE_KEY) === id) remove(ACTIVE_KEY);
}

export function getActiveId(): string | null {
  const id = read(ACTIVE_KEY);
  if (id === null) return null;
  return readIndex().some((e) => e.id === id) ? id : null;
}

export function setActiveId(id: string): void {
  write(ACTIVE_KEY, id);
}

export function getLocked(): boolean {
  return read(LOCKED_KEY) === "1";
}

export function setLocked(locked: boolean): void {
  write(LOCKED_KEY, locked ? "1" : "0");
}
