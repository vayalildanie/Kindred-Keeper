// @vitest-environment node
import { describe, expect, it } from "vitest";
import frozenText from "@/lib/progeny/frozen-text-101.json";
import {
  MIGRATION_TARGETS,
  migrateToCurrent,
  SUPPORTED_VERSIONS,
  UnsupportedVersionError,
} from "@/lib/progeny/migrate";
import { ProgenyError } from "@/lib/progeny/normalize";
import { CURRENT_VERSION } from "@/lib/progeny/version";

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function frozenCopy(input: unknown): unknown {
  return deepFreeze(JSON.parse(JSON.stringify(input)) as unknown);
}

function catchError(fn: () => unknown): Error {
  try {
    fn();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected an error");
}

const SUPPORTED = `11, progeny_1.0.0, progeny_1.0.1, ${CURRENT_VERSION}`;
const LEGACY = [11, "progeny_1.0.0"];

describe("migrateToCurrent: input and version gate", () => {
  it.each([[null], [[]], ["x"], [3], [undefined]])("rejects non-object %j", (raw) => {
    const error = catchError(() => migrateToCurrent(raw));
    expect(error).toBeInstanceOf(ProgenyError);
    expect(error.message).toBe("Character must be a JSON object");
  });

  it("lists supported versions", () => {
    expect(SUPPORTED_VERSIONS).toEqual([11, "progeny_1.0.0", "progeny_1.0.1", CURRENT_VERSION]);
  });

  it.each([
    [{ version: "progeny_9.9.9" }, "'progeny_9.9.9'"],
    [{ version: 12 }, "12"],
    [{}, "None"],
    [{ version: true }, "True"],
    [{ version: false }, "False"],
    [{ version: 11.5 }, "11.5"],
    [{ version: "11" }, "'11'"],
    [{ version: [11] }, "[11]"],
    [{ version: { a: 1 } }, "{'a': 1}"],
    [{ version: null }, "None"],
    [{ version: "it's" }, '"it\'s"'],
  ])("rejects %j", (raw, shown) => {
    const error = catchError(() => migrateToCurrent(raw));
    expect(error).toBeInstanceOf(UnsupportedVersionError);
    expect(error).toBeInstanceOf(ProgenyError);
    expect(error.message).toBe(`Unsupported version ${shown}; supported: ${SUPPORTED}`);
    expect((error as ProgenyError).path).toBe("version");
  });

  it("passes the current version through unchanged", () => {
    const raw = {
      version: CURRENT_VERSION,
      name: "Ana",
      ephemeral: { hunger: 2 },
    };
    const { data, warnings } = migrateToCurrent(frozenCopy(raw));
    expect(data).toEqual(raw);
    expect(warnings).toEqual([]);
    expect("sourceVersion" in data).toBe(false);
  });
});

describe("migrateToCurrent: legacy rules (11 and progeny_1.0.0)", () => {
  it.each(LEGACY)("%s: moves root fields and strips official:", (version) => {
    const { data } = migrateToCurrent({
      version,
      hunger: 3,
      experience: 10,
      notes: "n",
      ephemeral: { experienceSpent: 4 },
      disciplineLevels: { "official:presence": 2, auspex: 1 },
    });
    expect(data.version).toBe(CURRENT_VERSION);
    expect(data.sourceVersion).toBe(version);
    expect(data).not.toHaveProperty("hunger");
    expect(data).not.toHaveProperty("experience");
    expect(data).not.toHaveProperty("notes");
    expect(data.ephemeral).toEqual({ hunger: 3 });
    expect(data.advance).toEqual({ xpTotal: 10, xpSpent: 4, notes: "n" });
    expect(data.disciplineLevels).toEqual({ presence: 2, auspex: 1 });
  });

  it.each(LEGACY)("%s: reports conflicts like Python", (version) => {
    const cases: [Record<string, unknown>, string][] = [
      [{ hunger: 1, ephemeral: { hunger: 2 } }, "Conflicting hunger and ephemeral.hunger values"],
      [
        { experience: 1, advance: { xpTotal: 2 } },
        "Conflicting experience and advance.xpTotal values",
      ],
      [
        { ephemeral: { experienceSpent: 1 }, advance: { xpSpent: 2 } },
        "Conflicting experienceSpent and advance.xpSpent values",
      ],
      [{ notes: "a", advance: { notes: "b" } }, "Conflicting notes and advance.notes values"],
      [
        { disciplineLevels: { "official:auspex": 1, auspex: 2 } },
        "Conflicting disciplineLevels for auspex",
      ],
    ];
    for (const [extra, message] of cases) {
      const error = catchError(() => migrateToCurrent({ version, ...extra }));
      expect(error).toBeInstanceOf(ProgenyError);
      expect(error.message).toBe(message);
    }
  });

  it("equal duplicate values are not conflicts", () => {
    const { data } = migrateToCurrent({
      version: 11,
      hunger: 2,
      experience: 5,
      ephemeral: { hunger: 2 },
      advance: { xpTotal: 5 },
      disciplineLevels: { "official:auspex": 1, auspex: 1 },
    });
    expect(data.ephemeral).toEqual({ hunger: 2 });
    expect(data.advance).toEqual({ xpTotal: 5 });
    expect(data.disciplineLevels).toEqual({ auspex: 1 });
  });

  it("leaves non-object containers alone", () => {
    const { data } = migrateToCurrent({
      version: 11,
      hunger: 1,
      ephemeral: null,
      disciplineLevels: [1],
    });
    expect(data.hunger).toBe(1);
    expect(data.ephemeral).toBeNull();
    expect(data.disciplineLevels).toEqual([1]);
  });

  it("keeps __proto__ keys as data", () => {
    const raw = JSON.parse('{"version":11,"disciplineLevels":{"__proto__":2}}') as unknown;
    const { data } = migrateToCurrent(raw);
    const levels = data.disciplineLevels as Record<string, unknown>;
    expect(Object.keys(levels)).toEqual(["__proto__"]);
    expect(Object.getPrototypeOf(levels)).toBe(Object.prototype);
  });
});

describe("migrateToCurrent: chain", () => {
  it("native 1.0.1 text drops only entries equal to the frozen defaults", () => {
    const { data } = migrateToCurrent({
      version: "progeny_1.0.1",
      text: {
        "tabs.core": "Core",
        "tabs.powers": "Mine",
        notes: "Notes",
        custom: "x",
        n: 3,
      },
    });
    expect(data.text).toEqual({ "tabs.powers": "Mine", custom: "x", n: 3 });
    expect(data.sourceVersion).toBe("progeny_1.0.1");
    expect(data.version).toBe(CURRENT_VERSION);
  });

  it("legacy versions hop through 1.0.1 and drop default text", () => {
    for (const version of LEGACY) {
      const { data } = migrateToCurrent({
        version,
        text: { "core.game": "Vampire: the Masquerade V5", x: "y" },
      });
      expect(data.text).toEqual({ x: "y" });
      expect(data.sourceVersion).toBe(version);
    }
  });

  it("keeps an existing sourceVersion and tolerates non-object text", () => {
    const { data } = migrateToCurrent({
      version: "progeny_1.0.1",
      sourceVersion: "keep",
      text: "str",
    });
    expect(data.sourceVersion).toBe("keep");
    expect(data.text).toBe("str");
  });

  it("does not treat inherited names as defaults", () => {
    const { data } = migrateToCurrent({
      version: "progeny_1.0.1",
      text: { constructor: "x" },
    });
    expect(data.text).toEqual({ constructor: "x" });
  });

  it.each([11, "progeny_1.0.0", "progeny_1.0.1", CURRENT_VERSION])(
    "never mutates a frozen %s input",
    (version) => {
      const raw = {
        version,
        hunger: 3,
        notes: "n",
        ephemeral: { experienceSpent: 1 },
        disciplineLevels: { "official:a": 1 },
        text: { "tabs.core": "Core" },
      };
      const input = frozenCopy(raw);
      migrateToCurrent(input);
      expect(input).toEqual(raw);
    },
  );
});

describe("migration steps", () => {
  // Mirror of Python's test_steps_have_fixed_known_targets: targets are fixed literals,
  // so a version bump never silently re-points an old step at the new current version.
  it("have fixed, known targets", () => {
    expect(Object.fromEntries(MIGRATION_TARGETS)).toEqual({
      11: "progeny_1.0.1",
      "progeny_1.0.0": "progeny_1.0.1",
      "progeny_1.0.1": "progeny_1.0.2",
    });
    expect([...MIGRATION_TARGETS.keys()]).toEqual([11, "progeny_1.0.0", "progeny_1.0.1"]);
    for (const [source, target] of MIGRATION_TARGETS) {
      expect(MIGRATION_TARGETS.has(target) || target === CURRENT_VERSION, String(source)).toBe(true);
    }
  });
});

describe("frozen 1.0.1 text defaults", () => {
  it("is a table of strings that the step drops entirely", () => {
    const entries = Object.entries(frozenText);
    expect(entries.length).toBeGreaterThan(100);
    for (const [, value] of entries) expect(typeof value).toBe("string");
    const { data } = migrateToCurrent({
      version: "progeny_1.0.1",
      text: { ...frozenText },
    });
    expect(data.text).toEqual({});
  });
});
