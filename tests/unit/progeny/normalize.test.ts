// @vitest-environment node
import { describe, expect, it } from "vitest";
import { normalizeDocument, ProgenyError } from "@/lib/progeny/normalize";
import { CURRENT_VERSION } from "@/lib/progeny/version";
import { loadFixtureCases, type FixtureCase } from "./fixtures";

const V = CURRENT_VERSION;

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Task 6 owns current-version inputs and non-object inputs; legacy versions are Task 7's. */
function isTask6Case(c: FixtureCase): boolean {
  return !isPlainObject(c.input) || c.input.version === CURRENT_VERSION;
}

function frozenCopy(input: unknown): unknown {
  return deepFreeze(JSON.parse(JSON.stringify(input)) as unknown);
}

function catchError(fn: () => unknown): ProgenyError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ProgenyError);
    return error as ProgenyError;
  }
  throw new Error("expected a ProgenyError");
}

function dump(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n";
}

const cases = loadFixtureCases();
const task6 = cases.filter(isTask6Case);
const successes = task6.filter((c) => c.expectedText !== undefined);
const failures = task6.filter((c) => c.errorLines !== undefined);

describe("normalizeDocument: shared fixtures", () => {
  it("selects current-version and non-object cases by input, not by name", () => {
    expect(cases.length).toBeGreaterThanOrEqual(35);
    expect(successes.length).toBeGreaterThanOrEqual(8);
    expect(failures.length).toBeGreaterThanOrEqual(8);
  });

  it.each(successes.map((c) => [c.name, c] as const))(
    "%s: document text and warnings match Python",
    (_name, c) => {
      const input = frozenCopy(c.input);
      const { document, warnings } = normalizeDocument(input);
      expect(dump(document)).toBe(c.expectedText);
      expect(warnings).toEqual(c.warnings);
      expect(input).toEqual(c.input);
    },
  );

  it.each(failures.map((c) => [c.name, c] as const))(
    "%s: error message carries every error.txt line",
    (_name, c) => {
      const error = catchError(() => normalizeDocument(frozenCopy(c.input)));
      for (const line of c.errorLines ?? []) expect(error.message).toContain(line);
    },
  );

  // Python asserts the same round trip: every normalized document is a fixed point.
  it.each(
    cases.filter((c) => c.expectedText !== undefined).map((c) => [c.name, c] as const),
  )("%s: expected.json normalizes to itself", (_name, c) => {
    const expected: unknown = JSON.parse(c.expectedText ?? "");
    expect(dump(normalizeDocument(frozenCopy(expected)).document)).toBe(c.expectedText);
  });
});

describe("normalizeDocument: input shape and version", () => {
  it.each([[null], [[]], ["x"], [3], [""], [true], [undefined]])(
    "rejects non-object %j",
    (raw) => {
      const error = catchError(() => normalizeDocument(raw));
      expect(error.message).toBe("Character must be a JSON object");
      expect(error.path).toBe("");
    },
  );

  it("rejects versions other than the current one (migration comes first, later)", () => {
    for (const version of [undefined, 11, "progeny_9.9.9", true]) {
      const error = catchError(() => normalizeDocument({ version }));
      expect(error.path).toBe("version");
      expect(error.message).toContain("Unsupported version");
    }
    expect(catchError(() => normalizeDocument({ version: 12 })).message).toContain(
      "Unsupported version 12",
    );
  });

  it("does not mutate a frozen input with moved predator and extras", () => {
    const raw = { version: V, predator: "Alleycat", advance: { xpTotal: 2, x: [1] } };
    const input = frozenCopy(raw);
    const { document, warnings } = normalizeDocument(input);
    expect(input).toEqual(raw);
    expect(document.predatorType?.name).toBe("Alleycat");
    expect(warnings).toEqual([
      "predator: moved into predatorType.name",
      "clan: missing; using noir unless an explicit theme was supplied",
    ]);
  });
});

describe("normalizeDocument: Pydantic-shaped errors", () => {
  // Expected texts are Python's str(ValidationError) without the per-error URL lines.
  it.each([
    [
      { version: V, skills: { occult: true }, attributes: { wits: 9 }, name: 3 },
      "name",
      "3 validation errors for ProgenyDocument\nname\n  Input should be a valid string [type=string_type, input_value=3, input_type=int]\nattributes.wits\n  Input should be less than or equal to 5 [type=less_than_equal, input_value=9, input_type=int]\nskills.occult\n  Input should be a valid integer [type=int_type, input_value=True, input_type=bool]",
    ],
    [
      { version: V, generation: true },
      "generation.int",
      "2 validation errors for ProgenyDocument\ngeneration.int\n  Input should be a valid integer [type=int_type, input_value=True, input_type=bool]\ngeneration.str\n  Input should be a valid string [type=string_type, input_value=True, input_type=bool]",
    ],
    [
      { version: V, disciplines: [{ level: 2 }] },
      "disciplines.0.name",
      "1 validation error for ProgenyDocument\ndisciplines.0.name\n  Field required [type=missing, input_value={'level': 2}, input_type=dict]",
    ],
    [
      {
        humanity: 9,
        ephemeral: { humanityStains: 2 },
        version: V,
        note: "custom tail text here",
      },
      "",
      "1 validation error for ProgenyDocument\n  Value error, humanityStains exceeds empty Humanity boxes [type=value_error, input_value={'humanity': 9, 'ephemera...re', 'predatorType': {}}, input_type=dict]",
    ],
    [
      { version: V, advance: { xpTotal: 5, xpSpent: 1, xpAvailable: 3 } },
      "advance",
      "1 validation error for ProgenyDocument\nadvance\n  Value error, xpAvailable must equal xpTotal minus xpSpent [type=value_error, input_value={'xpTotal': 5, 'xpSpent': 1, 'xpAvailable': 3}, input_type=dict]",
    ],
    [
      { version: V, theme: "pink", predatorType: "x", maxHealth: "é".repeat(60) },
      "predatorType",
      "3 validation errors for ProgenyDocument\npredatorType\n  Input should be a valid dictionary or instance of PredatorType [type=model_type, input_value='x', input_type=str]\nmaxHealth\n  Input should be a valid integer [type=int_type, input_value='éééééééééééé...ééééééééééé', input_type=str]\ntheme\n  Value error, theme must be noir, gothic, or one of the 16 clan-* themes [type=value_error, input_value='pink', input_type=str]",
    ],
  ])("%j", (raw, path, message) => {
    const error = catchError(() => normalizeDocument(raw));
    expect(error.message).toBe(message);
    expect(error.path).toBe(path);
  });

  it("interpreter conflicts name the source field", () => {
    const error = catchError(() =>
      normalizeDocument({ version: V, predatorType: { name: "A" }, predator: "B" }),
    );
    expect(error.message).toBe("predator conflicts with predatorType.name");
    expect(error.path).toBe("predator");
  });

  it("treats numbers beyond safe integers as Python floats", () => {
    const error = catchError(() => normalizeDocument({ version: V, maxHealth: 1e300 }));
    expect(error.message).toBe(
      "1 validation error for ProgenyDocument\nmaxHealth\n  Input should be a valid integer [type=int_type, input_value=1e+300, input_type=float]",
    );
  });
});

describe("normalizeDocument: rules mirrored from Python", () => {
  it("keeps unknown keys after the declared fields in nested models", () => {
    const { document } = normalizeDocument({
      version: V,
      ephemeral: { zz: 1, hunger: 2 },
      merits: [{ zz: 1, name: "M", level: 2 }],
      story: { zz: 1, history: "h" },
      combat: { pools: { zz: 1 } },
    });
    const keys = (value: unknown): string[] => Object.keys(value as object);
    const ephemeral = keys(document.ephemeral);
    expect(ephemeral.at(-1)).toBe("zz");
    expect(ephemeral.indexOf("hunger")).toBeLessThan(ephemeral.indexOf("zz"));
    const merit = keys(document.merits?.[0]);
    expect(merit.at(-1)).toBe("zz");
    expect(merit.indexOf("name")).toBeLessThan(merit.indexOf("zz"));
    const story = keys(document.story);
    expect(story.at(-1)).toBe("zz");
    expect(story.indexOf("history")).toBeLessThan(story.indexOf("zz"));
    expect(keys(document.combat?.pools).at(-1)).toBe("zz");
    expect((document.ephemeral as Record<string, unknown>).zz).toBe(1);
    expect((document.merits?.[0] as Record<string, unknown>).zz).toBe(1);
    expect((document.story as Record<string, unknown>).zz).toBe(1);
  });

  it("clan warnings use Python's repr", () => {
    expect(normalizeDocument({ version: V, clan: "Weird'o" }).warnings).toEqual([
      "clan: \"Weird'o\" has no built-in theme; custom text is retained",
    ]);
    expect(
      normalizeDocument({ version: V, clan: "a\"b'c\n\x01​\xa0é" }).warnings,
    ).toEqual([
      "clan: 'a\"b\\'c\\n\\x01\\u200b\\xa0é' has no built-in theme; custom text is retained",
    ]);
  });

  it("warns about custom traits and infers discipline levels", () => {
    const { document, warnings } = normalizeDocument({
      version: V,
      clan: "Clan  the_Thin bloods ",
      attributes: { luck: 2 },
      skills: { zz: 1 },
      disciplines: [
        { name: "p", discipline: "Auspex", level: 2 },
        { name: "q", discipline: "Auspex", level: 3 },
        { name: "r", discipline: "Dominate", level: 1 },
        { name: "s", discipline: "Obfuscate", level: 4 },
      ],
      disciplineLevels: { Obfuscate: 1 },
    });
    expect(warnings).toEqual([
      "clan: 'Clan  the_Thin bloods ' has no built-in theme; custom text is retained",
      "attributes.luck: custom/unknown trait ID retained",
      "skills.zz: custom/unknown trait ID retained",
      "disciplineLevels.Auspex: inferred 3 from highest power level",
      "disciplineLevels.Dominate: inferred 1 from highest power level",
    ]);
    expect(document.disciplineLevels).toEqual({ Obfuscate: 1, Auspex: 3, Dominate: 1 });
    expect(document.theme).toBe("noir");
  });

  it("defaults subtitle, theme, bane text and power cost; omits xpAvailable; keeps extras last", () => {
    const { document, warnings } = normalizeDocument({
      version: V,
      clan: " Clan Thin-Bloods",
      concept: "x",
      bane: "b",
      advance: { xpTotal: 5, xpSpent: 1, xpAvailable: 4, zz: 1, aa: [1] },
      disciplines: [{ name: "p", rouseChecks: 2, x: 1 }, { name: "q" }],
    });
    expect(warnings).toEqual([]);
    expect(document.subtitle).toBe(" Clan Thin-Bloods · x");
    expect(document.theme).toBe("clan-thin-blood");
    expect(dump(document.bane)).toBe(dump({ name: "", text: "b" }));
    expect(dump(document.advance)).toBe(
      dump({
        xpTotal: 5,
        xpSpent: 1,
        xpLog: [],
        planned: "",
        inventory: "",
        resonance: "",
        feeding: [],
        notes: "",
        zz: 1,
        aa: [1],
      }),
    );
    expect(document.disciplines?.map((p) => p.cost)).toEqual(["2 Rouse", "Free"]);
    expect(Object.keys(document.disciplines?.[0] ?? {}).at(-1)).toBe("x");
  });

  it("keeps a __proto__ key as ordinary data", () => {
    const raw: unknown = JSON.parse(`{"version": "${V}", "__proto__": {"a": 1}}`);
    const { document } = normalizeDocument(raw);
    expect(Object.getPrototypeOf(document)).toBe(Object.prototype);
    expect(JSON.stringify(document)).toContain('"__proto__":{"a":1}');
  });
});
