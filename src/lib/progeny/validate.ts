/**
 * A small Pydantic-2 work-alike for the Progeny model: strict scalars, lists, dicts,
 * smart unions and models with extra="allow". Output key order matches `model_dump`:
 * declared fields in declaration order, then unknown keys in input order. Errors are
 * collected like Pydantic's and formatted with the same paths and phrases.
 */
import {
  isPyInt,
  isRecord,
  pyRepr,
  pyTypeName,
  setKey,
  truncateRepr,
  type JsonRecord,
} from "./python";

export type Loc = readonly (string | number)[];

export interface Issue {
  loc: Loc;
  type: string;
  msg: string;
  input: unknown;
}

export const INVALID: unique symbol = Symbol("invalid");
/** Returns the normalized value, or INVALID after recording issues. */
export type Validator = (input: unknown, loc: Loc, issues: Issue[]) => unknown;

function fail(issues: Issue[], loc: Loc, type: string, msg: string, input: unknown): typeof INVALID {
  issues.push({ loc, type, msg, input });
  return INVALID;
}

// ---- Scalars -------------------------------------------------------------

export const str: Validator = (input, loc, issues) =>
  typeof input === "string"
    ? input
    : fail(issues, loc, "string_type", "Input should be a valid string", input);

/** Strict int: rejects bool, str and floats (see isPyInt); then ge / le. */
export function int(min?: number, max?: number): Validator {
  return (input, loc, issues) => {
    if (!isPyInt(input)) {
      return fail(issues, loc, "int_type", "Input should be a valid integer", input);
    }
    if (min !== undefined && input < min) {
      return fail(issues, loc, "greater_than_equal", `Input should be greater than or equal to ${min}`, input);
    }
    if (max !== undefined && input > max) {
      return fail(issues, loc, "less_than_equal", `Input should be less than or equal to ${max}`, input);
    }
    return input;
  };
}

export const Rating = int(0, 5);
export const Count = int(0);
export const TrackSize = int(0, 100);
export const Ten = int(0, 10);

// ---- Combinators ---------------------------------------------------------

/** `X | None`: Pydantic reports the inner error at the field path. */
export function nullable(inner: Validator): Validator {
  return (input, loc, issues) => (input === null ? null : inner(input, loc, issues));
}

/** Smart union: first matching member; otherwise every member's errors, labelled. */
export function union(members: readonly (readonly [string, Validator])[]): Validator {
  return (input, loc, issues) => {
    const collected: Issue[] = [];
    for (const [label, member] of members) {
      const attempt: Issue[] = [];
      const value = member(input, [...loc, label], attempt);
      if (value !== INVALID) return value;
      collected.push(...attempt);
    }
    issues.push(...collected);
    return INVALID;
  };
}

export function list(item: Validator): Validator {
  return (input, loc, issues) => {
    if (!Array.isArray(input)) return fail(issues, loc, "list_type", "Input should be a valid list", input);
    let ok = true;
    const out = input.map((element: unknown, index) => {
      const value = item(element, [...loc, index], issues);
      if (value === INVALID) ok = false;
      return value;
    });
    return ok ? out : INVALID;
  };
}

export function dict(item: Validator): Validator {
  return (input, loc, issues) => {
    if (!isRecord(input)) return fail(issues, loc, "dict_type", "Input should be a valid dictionary", input);
    let ok = true;
    const out: JsonRecord = {};
    for (const [key, element] of Object.entries(input)) {
      const value = item(element, [...loc, key], issues);
      if (value === INVALID) ok = false;
      else setKey(out, key, value);
    }
    return ok ? out : INVALID;
  };
}

// ---- Models --------------------------------------------------------------

export interface Field {
  v: Validator;
  /** Absent key: use this; without it the field is required. */
  default?: () => unknown;
  /** Pydantic `mode="before"` field validator. */
  before?: (input: unknown) => unknown;
  /** Pydantic `mode="after"` field validator: a message means ValueError. Supplied values only. */
  check?: (value: unknown) => string | undefined;
  /** Validated but never emitted (`Field(exclude=True)`). */
  exclude?: boolean;
}

export interface ModelSpec {
  name: string;
  fields: Record<string, Field>;
  /** Pydantic `mode="after"` model validator: may fill values; a message means ValueError. */
  after?: (values: JsonRecord) => string | undefined;
}

export function model(spec: ModelSpec): Validator {
  return (input, loc, issues) => {
    if (!isRecord(input)) {
      return fail(issues, loc, "model_type", `Input should be a valid dictionary or instance of ${spec.name}`, input);
    }
    const values: JsonRecord = {};
    let ok = true;
    for (const [key, field] of Object.entries(spec.fields)) {
      if (!Object.hasOwn(input, key)) {
        if (field.default) {
          values[key] = field.default();
        } else {
          fail(issues, [...loc, key], "missing", "Field required", input);
          ok = false;
        }
        continue;
      }
      const raw = field.before ? field.before(input[key]) : input[key];
      let value = field.v(raw, [...loc, key], issues);
      const problem = value === INVALID ? undefined : field.check?.(value);
      if (problem) value = fail(issues, [...loc, key], "value_error", `Value error, ${problem}`, value);
      if (value === INVALID) ok = false;
      else values[key] = value;
    }
    if (!ok) return INVALID;
    const problem = spec.after?.(values);
    if (problem) return fail(issues, loc, "value_error", `Value error, ${problem}`, input);
    const out: JsonRecord = {};
    for (const [key, field] of Object.entries(spec.fields)) {
      if (!field.exclude) out[key] = values[key];
    }
    for (const [key, extra] of Object.entries(input)) {
      if (!Object.hasOwn(spec.fields, key)) setKey(out, key, extra);
    }
    return out;
  };
}

/** A nested model field defaulting to the model built from `{}`. */
export function sub(spec: ModelSpec): Field {
  const v = model(spec);
  return { v, default: () => v({}, [], []) };
}

export const text = (fallback = ""): Field => ({ v: str, default: () => fallback });
export const rated = (v: Validator, fallback: number): Field => ({ v, default: () => fallback });
export const listOf = (item: Validator): Field => ({ v: list(item), default: () => [] });
export const dictOf = (item: Validator): Field => ({ v: dict(item), default: () => ({}) });
export const optional = (v: Validator): Field => ({ v: nullable(v), default: () => null });
export const required = (v: Validator): Field => ({ v });

export const num = (values: JsonRecord, key: string): number => values[key] as number;

/** `str(ValidationError)` without the per-error documentation URL lines. */
export function formatIssues(title: string, issues: readonly Issue[]): string {
  const count = issues.length;
  const lines = [`${count} validation error${count === 1 ? "" : "s"} for ${title}`];
  for (const issue of issues) {
    if (issue.loc.length > 0) lines.push(issue.loc.join("."));
    const input = truncateRepr(pyRepr(issue.input));
    lines.push(`  ${issue.msg} [type=${issue.type}, input_value=${input}, input_type=${pyTypeName(issue.input)}]`);
  }
  return lines.join("\n");
}
