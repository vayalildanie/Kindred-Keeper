/**
 * Small Python semantics the contract depends on: `repr`, `str.strip`/`split`, `==`,
 * and how Pydantic names and truncates input values in its error messages.
 */

export type JsonRecord = Record<string, unknown>;

/** A JSON object (Python dict): a plain object, not an array or a class instance. */
export function isRecord(value: unknown): value is JsonRecord {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Deep copy of a JSON object (Python deepcopy); undefined for non-objects and non-JSON data. */
export function copyJsonObject(raw: unknown): JsonRecord | undefined {
  if (!isRecord(raw)) return undefined;
  try {
    const data: unknown = JSON.parse(JSON.stringify(raw));
    return isRecord(data) ? data : undefined;
  } catch {
    return undefined;
  }
}

/** Assign as an own data property, so keys like `__proto__` stay ordinary data. */
export function setKey(target: JsonRecord, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

// Characters for which Python's str.isspace() is true.
const PY_SPACE = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const EDGE_SPACE = new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, "g");
const SPACE_RUN = new RegExp(`[${PY_SPACE}]+`);

/** Python `str.strip()`. */
export function pyStrip(text: string): string {
  return text.replace(EDGE_SPACE, "");
}

/** Python `str.split()` with no separator. */
export function pySplit(text: string): string[] {
  const stripped = pyStrip(text);
  return stripped === "" ? [] : stripped.split(SPACE_RUN);
}

function isNumeric(value: unknown): value is number | boolean {
  return typeof value === "number" || typeof value === "boolean";
}

/** Python `==` on JSON values (`True == 1`, deep equality for lists and dicts). */
export function pyEquals(a: unknown, b: unknown): boolean {
  if (isNumeric(a) && isNumeric(b)) return Number(a) === Number(b);
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => pyEquals(item, b[index]))
    );
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && pyEquals(a[key], b[key]))
    );
  }
  return a === b;
}

/**
 * JSON.parse cannot tell `2` from `2.0`; a safe integer counts as Python `int`, anything
 * else (fractions, values beyond 2**53 such as `1e300`) as `float`.
 */
export function isPyInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

/** Python type name of a JSON value. */
export function pyTypeName(value: unknown): string {
  if (value === null || value === undefined) return "NoneType";
  if (typeof value === "boolean") return "bool";
  if (typeof value === "number") return isPyInt(value) ? "int" : "float";
  if (typeof value === "string") return "str";
  if (Array.isArray(value)) return "list";
  return "dict";
}

// Python's str.isprintable() is false for categories Other and Separator, except " ".
const NON_PRINTABLE = new RegExp("[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Co}\\p{Cn}\\p{Zl}\\p{Zp}\\p{Zs}]", "u");
const NAMED_ESCAPES: Record<string, string> = { "\t": "\\t", "\n": "\\n", "\r": "\\r", "\\": "\\\\" };

function reprString(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  let out = quote;
  for (const char of text) {
    if (char === quote) out += `\\${char}`;
    else if (Object.hasOwn(NAMED_ESCAPES, char)) out += NAMED_ESCAPES[char];
    else if (char !== " " && NON_PRINTABLE.test(char)) {
      const code = char.codePointAt(0) ?? 0;
      const hex = code.toString(16);
      if (code < 0x100) out += `\\x${hex.padStart(2, "0")}`;
      else if (code < 0x10000) out += `\\u${hex.padStart(4, "0")}`;
      else out += `\\U${hex.padStart(8, "0")}`;
    } else out += char;
  }
  return out + quote;
}

function reprNumber(value: number): string {
  if (Number.isNaN(value)) return "nan";
  if (!Number.isFinite(value)) return value > 0 ? "inf" : "-inf";
  if (Number.isSafeInteger(value)) return String(value);
  // Python floats use exponent form below 1e-4 and from 1e16, with a two-digit exponent.
  if (Math.abs(value) < 1e-4 || Math.abs(value) >= 1e16) {
    return value.toExponential().replace(/e([+-])(\d)$/, "e$10$2");
  }
  return String(value);
}

/** Python `repr()` of a JSON value. */
export function pyRepr(value: unknown): string {
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return reprNumber(value);
  if (typeof value === "string") return reprString(value);
  if (Array.isArray(value)) return `[${value.map(pyRepr).join(", ")}]`;
  if (typeof value === "object") {
    const items = Object.entries(value).map(([k, v]) => `${reprString(k)}: ${pyRepr(v)}`);
    return `{${items.join(", ")}}`;
  }
  return String(value);
}

function utf8Length(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
}

/** Pydantic-core keeps reprs up to 50 UTF-8 bytes; longer ones become 25 bytes...24 bytes. */
export function truncateRepr(text: string): string {
  const chars = Array.from(text);
  const bytes = chars.map(utf8Length);
  if (bytes.reduce((sum, n) => sum + n, 0) <= 50) return text;
  let head = 0;
  for (let used = 0; head < chars.length && used + bytes[head] <= 25; head++) used += bytes[head];
  let tail = chars.length;
  for (let used = 0; tail > 0 && used + bytes[tail - 1] <= 24; tail--) used += bytes[tail - 1];
  return `${chars.slice(0, head).join("")}...${chars.slice(tail).join("")}`;
}
