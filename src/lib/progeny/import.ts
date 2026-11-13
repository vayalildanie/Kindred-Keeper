/** Entry points for bringing a character into the app: migrate, then normalize. */
import { NOT_AN_OBJECT, ProgenyError } from "./errors";
import { migrateToCurrent } from "./migrate";
import { normalizeDocument, type Normalized } from "./normalize";
import { pyStrip } from "./python";

/** Mirrors Python `interpret()`: migration warnings come first, then the normalizer's. */
export function importCharacter(raw: unknown): Normalized {
  const migrated = migrateToCurrent(raw);
  const { document, warnings } = normalizeDocument(migrated.data);
  return { document, warnings: [...migrated.warnings, ...warnings] };
}

/** Parse the text of a JSON file (optional BOM, any JSON whitespace); throws ProgenyError. */
export function readJsonFile(text: string): unknown {
  const body = text.startsWith("\uFEFF") ? text.slice(1) : text;
  if (pyStrip(body) === "") throw new ProgenyError("File is empty");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new ProgenyError("File is not valid JSON");
  }
}

/** Parse the text of a character file (optional BOM, any JSON whitespace) and import it. */
export function parseCharacterFile(text: string): Normalized {
  const raw = readJsonFile(text);
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ProgenyError(NOT_AN_OBJECT);
  }
  return importCharacter(raw);
}
