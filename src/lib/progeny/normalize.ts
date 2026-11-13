/**
 * TypeScript twin of `kindred_progeny.interpreter.interpret` for documents already at
 * CURRENT_VERSION. Python is the contract authority; `schema/fixtures` pins the output.
 */
import { ATTRIBUTES, CLANS, SKILLS, clanKey } from "./defaults";
import { isRecord, pyEquals, pyRepr, pyStrip, setKey, type JsonRecord } from "./python";
import { formatDocumentIssues, validateDocument } from "./rules";
import type { ProgenyDocument } from "./types.generated";
import { CURRENT_VERSION } from "./version";

export class ProgenyError extends Error {
  /** Dotted field path of the (first) problem; "" for the document as a whole. */
  path: string;

  constructor(message: string, path = "") {
    super(message);
    this.name = "ProgenyError";
    this.path = path;
  }
}

export interface Normalized {
  document: ProgenyDocument;
  warnings: string[];
}

const NOT_AN_OBJECT = "Character must be a JSON object";

/** Deep copy (Python's deepcopy) and version gate. Migration (Task 7) slots in here. */
function currentCopy(raw: unknown): JsonRecord {
  if (!isRecord(raw)) throw new ProgenyError(NOT_AN_OBJECT);
  let data: unknown;
  try {
    data = JSON.parse(JSON.stringify(raw));
  } catch {
    throw new ProgenyError(NOT_AN_OBJECT); // cycles or BigInt: not JSON data
  }
  if (!isRecord(data)) throw new ProgenyError(NOT_AN_OBJECT);
  const version = Object.hasOwn(data, "version") ? data.version : null;
  if (version !== CURRENT_VERSION) {
    throw new ProgenyError(
      `Unsupported version ${pyRepr(version)}; supported: ${CURRENT_VERSION}`,
      "version",
    );
  }
  return data;
}

/** `_merge_predator`: predatorType.name is the only predator source. Mutates `data`. */
function mergePredator(data: JsonRecord, warnings: string[]): void {
  let predatorType = Object.hasOwn(data, "predatorType") ? data.predatorType : null;
  if (predatorType === null) {
    predatorType = {};
    setKey(data, "predatorType", predatorType);
  }
  if (!isRecord(predatorType)) return; // model validation reports the bad shape
  const sources: [string, JsonRecord, string][] = [["predator", data, "predator"]];
  if (Object.hasOwn(data, "advance") && isRecord(data.advance)) {
    sources.push(["advance.predatorType", data.advance, "predatorType"]);
  }
  for (const [label, holder, key] of sources) {
    if (!Object.hasOwn(holder, key)) continue;
    const value = holder[key];
    delete holder[key];
    const name = Object.hasOwn(predatorType, "name") ? predatorType.name : "";
    if (value === "" || value === null || pyEquals(value, name)) continue;
    if (name === "" || name === null) {
      setKey(predatorType, "name", value);
      warnings.push(`${label}: moved into predatorType.name`);
    } else {
      throw new ProgenyError(`${label} conflicts with predatorType.name`, label);
    }
  }
}

/** Warnings and inference `interpret()` adds after model validation. Mutates `doc`. */
function interpretValidated(doc: JsonRecord, warnings: string[]): void {
  const clan = doc.clan as string;
  if (pyStrip(clan) === "") {
    warnings.push("clan: missing; using noir unless an explicit theme was supplied");
  } else if (!CLANS.includes(clanKey(clan))) {
    warnings.push(`clan: ${pyRepr(clan)} has no built-in theme; custom text is retained`);
  }
  for (const [section, known] of [
    ["attributes", ATTRIBUTES],
    ["skills", SKILLS],
  ] as const) {
    for (const key of Object.keys(doc[section] as JsonRecord)) {
      if (!known.includes(key)) warnings.push(`${section}.${key}: custom/unknown trait ID retained`);
    }
  }
  // A rating is NOT the number of purchased powers: infer only when no rating exists.
  const levels = doc.disciplineLevels as JsonRecord;
  const inferred = new Map<string, number>();
  for (const power of doc.disciplines as JsonRecord[]) {
    const discipline = power.discipline as string;
    if (discipline && !Object.hasOwn(levels, discipline)) {
      inferred.set(discipline, Math.max(inferred.get(discipline) ?? 0, power.level as number));
    }
  }
  for (const [name, level] of inferred) {
    setKey(levels, name, level);
    warnings.push(`disciplineLevels.${name}: inferred ${level} from highest power level`);
  }
}

/**
 * Normalize a current-version Progeny document exactly as Python's `interpret()` does.
 * Never mutates `raw`. Throws ProgenyError for anything Python rejects.
 */
export function normalizeDocument(raw: unknown): Normalized {
  const data = currentCopy(raw);
  const warnings: string[] = [];
  mergePredator(data, warnings);
  const { value, issues } = validateDocument(data);
  if (value === undefined) {
    throw new ProgenyError(formatDocumentIssues(issues), issues[0]?.loc.join(".") ?? "");
  }
  interpretValidated(value, warnings);
  return { document: value as ProgenyDocument, warnings };
}
