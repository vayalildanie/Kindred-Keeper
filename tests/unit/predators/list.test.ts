import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { PREDATOR_TYPES, findPredatorType } from "@/lib/predators/list";

describe("predator types reference (1.09)", () => {
  it("matches docs/predator-types.yaml exactly in content and order", () => {
    const raw = parse(readFileSync(join(process.cwd(), "docs/predator-types.yaml"), "utf8")) as {
      predator_types: unknown[];
    };
    expect(PREDATOR_TYPES).toEqual(raw.predator_types);
    expect(PREDATOR_TYPES).toHaveLength(18);
    expect(new Set(PREDATOR_TYPES.map((p) => p.name)).size).toBe(18);
  });

  it("keeps advantages, flaws and Humanity in their own fields", () => {
    for (const p of PREDATOR_TYPES) {
      expect(Array.isArray(p.advantages), p.name).toBe(true);
      expect(Array.isArray(p.flaws), p.name).toBe(true);
      expect(p, p.name).not.toHaveProperty("other_changes");
      for (const text of [...p.advantages, ...p.flaws, ...(p.other ?? [])]) {
        expect(typeof text, p.name).toBe("string");
        expect(text, p.name).not.toMatch(/Humanity/);
      }
    }
    const humanity = Object.fromEntries(PREDATOR_TYPES.filter((p) => p.humanity !== undefined).map((p) => [p.name, p.humanity]));
    expect(humanity).toEqual({
      Alleycat: -1,
      "Blood Leech": -1,
      Consensualist: 1,
      Farmer: 1,
      "Grim Reaper": 1,
      Montero: -1,
      Pursuer: -1,
    });
  });

  it("spells Iron Gullet one way (1.14 patch)", () => {
    const all = PREDATOR_TYPES.flatMap((p) => [...p.advantages, ...p.flaws]);
    expect(all.filter((t) => /iron.?gullet/i.test(t)).every((t) => t.includes("Iron Gullet"))).toBe(true);
    expect(all.filter((t) => t.includes("Iron Gullet"))).toHaveLength(2);
  });

  it("Roadside Killer's flaw has its dot (1.14 patch)", () => {
    expect(findPredatorType("Roadside Killer")?.flaws).toEqual(["Prey Exclusion (locals, 1 dot)"]);
  });

  it("matches ignoring case and outer whitespace only, and leaves unknown as null", () => {
    expect(findPredatorType(" sandMAN ")?.name).toBe("Sandman");
    expect(findPredatorType("Sandman")?.name).toBe("Sandman");
    expect(findPredatorType("Velvet Shadow")).toBeNull();
    expect(findPredatorType("")).toBeNull();
    expect(findPredatorType(null)).toBeNull();
  });

  it("has use text on every hunting roll and distinct notes for no-pool entries", () => {
    const noPoolNotes: string[] = [];
    for (const p of PREDATOR_TYPES) {
      if (p.hunting_rolls.length === 0) {
        expect(p.hunting_note).toBeTruthy();
        noPoolNotes.push(p.hunting_note!);
      } else {
        for (const r of p.hunting_rolls) {
          expect(r.pool).toBeTruthy();
          expect(r.use).toBeTruthy();
        }
      }
    }
    expect(noPoolNotes).toHaveLength(2);
    expect(new Set(noPoolNotes).size).toBe(2);
  });
});
