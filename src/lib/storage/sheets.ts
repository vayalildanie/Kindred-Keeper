/**
 * Browser storage for characters as YAML text (localStorage).
 *
 * Keys: kk.sheet.index (JSON list of { storageKey, id, name }), kk.sheet.<uuid> (the YAML
 * text exactly as written), kk.sheet.active, kk.locked. Legacy keys from the old JSON format (kk.characters,
 * kk.doc.*, kk.active, kk.rolllog.*) are only read for the one-time download notice.
 * Safe to import during server rendering: nothing touches `window` at import time.
 */
import { ensureId } from "@/lib/sheet/edit";
import { readSheet } from "@/lib/sheet/read";

const INDEX_KEY = "kk.sheet.index";
const ACTIVE_KEY = "kk.sheet.active";
const LOCKED_KEY = "kk.locked";
const LEGACY_INDEX = "kk.characters";

export type StorageFailure = "quota" | "unavailable";
export type SaveResult = { ok: true } | { ok: false; reason: StorageFailure };
export interface SheetSummary {
  storageKey: string;
  id: string;
  name: string;
  readable: boolean;
}
interface IndexEntry {
  storageKey: string;
  id: string;
  name: string;
}

/** Thrown when a new character could not be persisted. */
export class StorageError extends Error {
  readonly reason: StorageFailure;
  constructor(reason: StorageFailure) {
    super(`Could not save character (${reason})`);
    this.name = "StorageError";
    this.reason = reason;
  }
}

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

function keys(): string[] {
  const s = store();
  if (!s) return [];
  try {
    return Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => k !== null);
  } catch {
    return [];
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
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is IndexEntry =>
        typeof e === "object" && e !== null && typeof e.storageKey === "string" && typeof e.id === "string" && typeof e.name === "string",
    );
  } catch {
    return [];
  }
}

const writeIndex = (entries: IndexEntry[]) => write(INDEX_KEY, JSON.stringify(entries));

function opened(text: string) {
  const r = readSheet(text);
  if (!r.ok) throw new Error("refusing to store a file that does not open");
  return r.sheet;
}

export function listSheets(): SheetSummary[] {
  return readIndex().map((e) => {
    const text = read(e.storageKey);
    return { ...e, readable: text !== null && readSheet(text).ok };
  });
}

export function loadText(storageKey: string): string | null {
  return read(storageKey);
}

export function saveText(storageKey: string, text: string): SaveResult {
  const sheet = opened(text);
  const saved = write(storageKey, text);
  if (!saved.ok) return saved;
  const index = readIndex();
  const entry = index.find((e) => e.storageKey === storageKey);
  const id = sheet.tracking.id ?? entry?.id ?? "";
  if (entry && entry.name === sheet.name && entry.id === id) return saved;
  if (entry) Object.assign(entry, { name: sheet.name, id });
  else index.push({ storageKey, id, name: sheet.name });
  return writeIndex(index);
}

/** Stores a new character (adding an id if it has none) and returns its storage key. */
export function createSheet(text: string): string {
  opened(text);
  const withId = ensureId(text).text;
  const storageKey = `kk.sheet.${crypto.randomUUID()}`;
  const saved = saveText(storageKey, withId);
  if (!saved.ok) {
    remove(storageKey);
    throw new StorageError(saved.reason);
  }
  return storageKey;
}

export function removeSheet(storageKey: string): void {
  remove(storageKey);
  const index = readIndex();
  if (index.some((e) => e.storageKey === storageKey)) writeIndex(index.filter((e) => e.storageKey !== storageKey));
  if (read(ACTIVE_KEY) === storageKey) remove(ACTIVE_KEY);
}

export function getActiveKey(): string | null {
  const key = read(ACTIVE_KEY);
  if (key === null) return null;
  return readIndex().some((e) => e.storageKey === key) ? key : null;
}

export function setActiveKey(storageKey: string): void {
  write(ACTIVE_KEY, storageKey);
}

export function getLocked(): boolean {
  return read(LOCKED_KEY) === "1";
}

export function setLocked(locked: boolean): void {
  write(LOCKED_KEY, locked ? "1" : "0");
}

export interface LegacyEntry {
  key: string;
  name: string;
  json: string;
}

/** Characters stored by the old JSON version of the app, untouched. */
export function legacyEntries(): LegacyEntry[] {
  const names = new Map<string, string>();
  try {
    const idx: unknown = JSON.parse(read(LEGACY_INDEX) ?? "[]");
    if (Array.isArray(idx)) {
      for (const e of idx) if (e && typeof e.id === "string" && typeof e.name === "string") names.set(e.id, e.name);
    }
  } catch {
    // a corrupt old index only loses the names
  }
  return keys()
    .filter((k) => k.startsWith("kk.doc."))
    .sort()
    .map((k) => ({ key: k, name: names.get(k.slice("kk.doc.".length)) || "Unnamed", json: read(k) ?? "" }));
}

/** Removes every legacy old-format key; new kk.sheet.* keys and kk.locked stay. */
export function clearLegacy(): void {
  for (const k of keys()) {
    if (k.startsWith("kk.doc.") || k.startsWith("kk.rolllog.") || k === LEGACY_INDEX || k === "kk.active") remove(k);
  }
}
