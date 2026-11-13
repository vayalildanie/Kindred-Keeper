/**
 * Migration chain, mirroring `kindred_progeny.migrations`: every supported source version
 * maps to a step toward the current version. This is the only place in src/ allowed to
 * spell out version literals.
 */
import versionSource from "../../../schema/version.json";
import { NOT_AN_OBJECT, ProgenyError } from "./errors";
import frozenText101 from "./frozen-text-101.json";
import { copyJsonObject, isRecord, pyEquals, pyRepr, setKey, type JsonRecord } from "./python";

const CURRENT: string = versionSource.current;

type Step = (data: JsonRecord) => string[];

export class UnsupportedVersionError extends ProgenyError {
  constructor(message: string) {
    super(message, "version");
    this.name = "UnsupportedVersionError";
  }
}

const has = (record: JsonRecord, key: string): boolean => Object.hasOwn(record, key);

/** Python `dict.setdefault`; returns the stored value. */
function setDefault(record: JsonRecord, key: string, value: unknown): unknown {
  if (!has(record, key)) setKey(record, key, value);
  return record[key];
}

/** Legacy shape fixes shared by Progeny 11 and progeny_1.0.0. Mutates `data` (a copy). */
function legacyRules(data: JsonRecord): string[] {
  // Hunger at the root moves into ephemeral; experience/notes move into advance.
  const state = setDefault(data, "ephemeral", {});
  const advance = setDefault(data, "advance", {});
  if (isRecord(state) && isRecord(advance)) {
    if (has(data, "hunger")) {
      const hunger = data.hunger;
      delete data.hunger;
      if (has(state, "hunger") && !pyEquals(state.hunger, hunger)) {
        throw new ProgenyError("Conflicting hunger and ephemeral.hunger values");
      }
      setDefault(state, "hunger", hunger);
    }
    const moves: [string, string, JsonRecord][] = [
      ["experience", "xpTotal", data],
      ["experienceSpent", "xpSpent", state],
      ["notes", "notes", data],
    ];
    for (const [old, target, source] of moves) {
      if (!has(source, old)) continue;
      const value = source[old];
      delete source[old];
      if (has(advance, target) && !pyEquals(advance[target], value)) {
        throw new ProgenyError(`Conflicting ${old} and advance.${target} values`);
      }
      setDefault(advance, target, value);
    }
  }

  // Upstream v11 prefixes built-in discipline IDs with official:.
  const levels = has(data, "disciplineLevels") ? data.disciplineLevels : {};
  if (isRecord(levels)) {
    const normalized: JsonRecord = {};
    for (const [key, value] of Object.entries(levels)) {
      const name = key.startsWith("official:") ? key.slice("official:".length) : key;
      if (has(normalized, name) && !pyEquals(normalized[name], value)) {
        throw new ProgenyError(`Conflicting disciplineLevels for ${name}`);
      }
      setKey(normalized, name, value);
    }
    setKey(data, "disciplineLevels", normalized);
  }
  return [];
}

/** Frozen copy of the complete 1.0.1 default text (see frozen-text-101.json). Never edit. */
const TEXT_DEFAULTS_101: Readonly<Record<string, string>> = frozenText101;

/** 1.0.2 keeps only per-sheet text overrides; drop entries equal to the 1.0.1 defaults. */
function text101To102(data: JsonRecord): string[] {
  const text = has(data, "text") ? data.text : undefined;
  if (isRecord(text)) {
    const kept: JsonRecord = {};
    for (const [key, value] of Object.entries(text)) {
      const isDefault =
        typeof value === "string" &&
        has(TEXT_DEFAULTS_101, key) &&
        TEXT_DEFAULTS_101[key] === value;
      if (!isDefault) setKey(kept, key, value);
    }
    setKey(data, "text", kept);
  }
  return [];
}

// source version -> (fixed target version, step); each step goes to the next version,
// never straight to the current one. Native Progeny 11 is a number and enters at its own step.
const STEPS: ReadonlyMap<string | number, readonly [string, Step]> = new Map<
  string | number,
  readonly [string, Step]
>([
  [11, ["progeny_1.0.1", legacyRules]],
  ["progeny_1.0.0", ["progeny_1.0.1", legacyRules]],
  ["progeny_1.0.1", ["progeny_1.0.2", text101To102]],
]);

/** Source version -> fixed target version, for the drift test against Python's STEPS. */
export const MIGRATION_TARGETS: ReadonlyMap<string | number, string> = new Map(
  [...STEPS].map(([source, [target]]) => [source, target]),
);

/** Versions the app can read, oldest first. */
export const SUPPORTED_VERSIONS: readonly (string | number)[] = [...STEPS.keys(), CURRENT];

export interface Migrated {
  data: JsonRecord;
  warnings: string[];
}

/** Return the data at the current version plus warnings. Never mutates `raw`. */
export function migrateToCurrent(raw: unknown): Migrated {
  const data = copyJsonObject(raw);
  if (data === undefined) throw new ProgenyError(NOT_AN_OBJECT);
  const source: unknown = has(data, "version") ? data.version : null;
  const warnings: string[] = [];
  let version = source;
  while (version !== CURRENT) {
    const entry =
      typeof version === "string" || typeof version === "number" ? STEPS.get(version) : undefined;
    if (entry === undefined) {
      throw new UnsupportedVersionError(
        `Unsupported version ${pyRepr(source)}; supported: ${SUPPORTED_VERSIONS.join(", ")}`,
      );
    }
    const [target, step] = entry;
    warnings.push(...step(data));
    setKey(data, "version", target);
    setDefault(data, "sourceVersion", source);
    version = target;
  }
  return { data, warnings };
}
