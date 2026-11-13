// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  blankDocument, clampToCapacity, disciplineRating, getAt, healthCapacity, healthTrack, setAt,
  specialtiesFor, willpowerCapacity, willpowerTrack, withHealthTrack, withWillpowerTrack, xpAvailable,
} from "@/lib/progeny/document";
import { importCharacter } from "@/lib/progeny/import";
import { normalizeDocument } from "@/lib/progeny/normalize";
import { CURRENT_VERSION } from "@/lib/progeny/version";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";

function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === "object") {
    for (const c of Object.values(v)) deepFreeze(c);
    Object.freeze(v);
  }
  return v;
}
const make = (extra: Record<string, unknown> = {}): ProgenyDocument =>
  deepFreeze(normalizeDocument({ version: CURRENT_VERSION, ...extra }).document);

describe("blankDocument", () => {
  it("is current version, Hunger 0, and equals its own normalization", () => {
    const b = blankDocument();
    expect(b.version).toBe(CURRENT_VERSION);
    expect(b.ephemeral?.hunger).toBe(0);
    expect(normalizeDocument(b).document).toEqual(b);
  });
  it("returns a fresh object each call", () => {
    expect(blankDocument()).not.toBe(blankDocument());
  });
});

describe("capacities", () => {
  it("health is Stamina + 3 when maxHealth is null", () => {
    expect(healthCapacity(make({ attributes: { stamina: 3 } }))).toBe(6);
  });
  it("explicit maxHealth wins, including 0", () => {
    expect(healthCapacity(make({ maxHealth: 8 }))).toBe(8);
    expect(healthCapacity(make({ maxHealth: 0 }))).toBe(0);
  });
  it("willpower derived and explicit incl 0", () => {
    expect(willpowerCapacity(make({ attributes: { composure: 2, resolve: 3 } }))).toBe(5);
    expect(willpowerCapacity(make({ willpower: 0 }))).toBe(0);
    expect(willpowerCapacity(make({ willpower: 7 }))).toBe(7);
  });
  it("stamina change raises derived capacity only", () => {
    const d = make({ attributes: { stamina: 3 } });
    expect(healthCapacity(setAt(d, "attributes.stamina", 4))).toBe(7);
    const e = make({ attributes: { stamina: 3 }, maxHealth: 5 });
    expect(healthCapacity(setAt(e, "attributes.stamina", 4))).toBe(5);
  });
  it("labels never drive a calculation", () => {
    const d = make({ attributes: { stamina: 3 } });
    const r = setAt(d, "text.attributes.stamina", "Grit");
    expect(healthCapacity(r)).toBe(healthCapacity(d));
    expect(willpowerCapacity(r)).toBe(willpowerCapacity(d));
  });
});

describe("xp and disciplines", () => {
  it("xpAvailable is total minus spent", () => {
    expect(xpAvailable(make({ advance: { xpTotal: 10, xpSpent: 4 } }))).toBe(6);
  });
  it("disciplineRating uses the stored rating, not power count", () => {
    const d = make({
      disciplineLevels: { dominate: 3 },
      disciplines: [{ name: "Compel", discipline: "dominate", level: 1 }],
    });
    expect(disciplineRating(d, "dominate")).toBe(3);
    expect(disciplineRating(d, "auspex")).toBe(0);
  });
  it("specialtiesFor lists names for a skill", () => {
    const d = make({
      skillSpecialties: [
        { skill: "occult", name: "Rituals" },
        { skill: "brawl", name: "Kindred" },
        { skill: "occult", name: "Wards" },
      ],
    });
    expect(specialtiesFor(d, "occult")).toEqual(["Rituals", "Wards"]);
    expect(specialtiesFor(d, "melee")).toEqual([]);
  });
});

describe("getAt / setAt", () => {
  const d = make({ merits: [{ name: "Haven", level: 1 }, { name: "Herd", level: 2 }], attributes: { stamina: 2 } });
  it("reads dotted paths with array indices", () => {
    expect(getAt(d, "merits.1.name")).toBe("Herd");
    expect(getAt(d, "attributes.stamina")).toBe(2);
    expect(getAt(d, "nope.deep.path")).toBeUndefined();
    expect(getAt(d, "merits.9.name")).toBeUndefined();
  });
  it("returns a new doc and leaves the original untouched", () => {
    const n = setAt(d, "merits.0.name", "Safe House");
    expect(n).not.toBe(d);
    expect(getAt(d, "merits.0.name")).toBe("Haven");
    expect(getAt(n, "merits.0.name")).toBe("Safe House");
  });
  it("shares structure off the changed path", () => {
    const n = setAt(d, "merits.0.name", "X");
    expect(n.merits?.[1]).toBe(d.merits?.[1]);
    expect(n.attributes).toBe(d.attributes);
    expect(n.merits).not.toBe(d.merits);
  });
  it("creates missing intermediates as objects", () => {
    const n = setAt(d, "story.relationships.0.name", "Ann");
    expect(getAt(n, "story.relationships.0.name")).toBe("Ann");
    const m = setAt(d, "text.skills", { occult: "Dark" });
    expect(getAt(m, "text.skills.occult")).toBe("Dark");
  });
  it("guards array indices: append at length, throw beyond or malformed", () => {
    expect(() => setAt(d, "merits.9", {})).toThrow();
    expect(() => setAt(d, "merits.x", {})).toThrow();
    expect(() => setAt(d, "merits.-1", {})).toThrow();
    const n = setAt(d, "merits.2", { name: "New", level: 1 });
    expect(n.merits).toHaveLength(3);
    expect(d.merits).toHaveLength(2);
  });
  it("rejects prototype-polluting segments", () => {
    for (const p of ["__proto__.x", "a.constructor.b", "prototype", "attributes.__proto__.polluted"]) {
      expect(() => setAt(d, p, 1)).toThrow();
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it("getAt does not walk the prototype chain", () => {
    expect(getAt(d, "constructor")).toBeUndefined();
    expect(getAt(d, "attributes.toString")).toBeUndefined();
  });
});

describe("tracks", () => {
  it("round-trips damage through withHealthTrack", () => {
    const d = make({ attributes: { stamina: 1 } });
    const w = withHealthTrack(d, ["aggravated", "superficial", "", ""]);
    expect(w.ephemeral?.aggravatedDamage).toBe(1);
    expect(w.ephemeral?.superficialDamage).toBe(1);
    expect(healthTrack(w)).toEqual(["aggravated", "superficial", "", ""]);
  });
  it("Stamina 3 gives length 6 with counts kept", () => {
    const d = withHealthTrack(make({ attributes: { stamina: 1 } }), ["aggravated", "superficial", "", ""]);
    const t = healthTrack(setAt(d, "attributes.stamina", 3));
    expect(t).toHaveLength(6);
    expect(t.slice(0, 2)).toEqual(["aggravated", "superficial"]);
  });
  it("willpower track round-trips and does not touch health", () => {
    const d = make({ attributes: { composure: 2, resolve: 2 } });
    const w = withWillpowerTrack(d, ["superficial", "superficial", "", ""]);
    expect(w.ephemeral?.superficialWillpowerDamage).toBe(2);
    expect(willpowerTrack(w)).toEqual(["superficial", "superficial", "", ""]);
    expect(w.ephemeral?.superficialDamage).toBe(d.ephemeral?.superficialDamage);
  });
  it("does not mutate frozen input", () => {
    const d = make();
    const before = [d.ephemeral?.superficialDamage, d.ephemeral?.aggravatedDamage];
    expect(() => withHealthTrack(d, ["superficial"])).not.toThrow();
    expect([d.ephemeral?.superficialDamage, d.ephemeral?.aggravatedDamage]).toEqual(before);
    expect(before).toEqual([0, 0]);
  });
  it("normalized doc with no explicit stamina has health capacity 4", () => {
    expect(healthCapacity(make())).toBe(4);
  });
  it("withHealthTrack writes counts only, whatever the box count", () => {
    const w = withHealthTrack(make(), ["superficial", "superficial", "aggravated"]);
    expect(w.ephemeral?.superficialDamage).toBe(2);
    expect(w.ephemeral?.aggravatedDamage).toBe(1);
    expect(w.maxHealth).toBeNull();
    expect(healthTrack(w)).toHaveLength(4);
  });
});

describe("clampToCapacity", () => {
  const withState = (doc: ProgenyDocument, ephemeral: Record<string, number>, extra: Partial<ProgenyDocument> = {}) =>
    deepFreeze({ ...doc, ...extra, ephemeral: { ...doc.ephemeral, ...ephemeral } }) as ProgenyDocument;

  it("returns the same object when within capacity", () => {
    const doc = withState(make(), { superficialDamage: 2, aggravatedDamage: 2, humanityStains: 3 });
    expect(clampToCapacity(doc)).toBe(doc);
  });

  it("keeps aggravated health damage and trims superficial", () => {
    const doc = withState(make(), { superficialDamage: 4, aggravatedDamage: 2 }); // capacity 4
    const out = clampToCapacity(doc);
    expect(out.ephemeral).toMatchObject({ aggravatedDamage: 2, superficialDamage: 2 });
    expect(doc.ephemeral?.superficialDamage).toBe(4);
  });

  it("trims aggravated only when it alone exceeds capacity", () => {
    const out = clampToCapacity(withState(make(), { superficialDamage: 3, aggravatedDamage: 6 }));
    expect(out.ephemeral).toMatchObject({ aggravatedDamage: 4, superficialDamage: 0 });
  });

  it("clamps willpower damage the same way", () => {
    const out = clampToCapacity(
      withState(make(), { superficialWillpowerDamage: 3, aggravatedWillpowerDamage: 1 }), // capacity 2
    );
    expect(out.ephemeral).toMatchObject({ aggravatedWillpowerDamage: 1, superficialWillpowerDamage: 1 });
  });

  it("respects an explicit maxHealth", () => {
    const out = clampToCapacity(withState(make(), { superficialDamage: 8 }, { maxHealth: 6 }));
    expect(out.ephemeral?.superficialDamage).toBe(6);
  });

  it("clamps humanityStains to the empty Humanity boxes", () => {
    const out = clampToCapacity(withState(make(), { humanityStains: 5 }, { humanity: 8 }));
    expect(out.ephemeral?.humanityStains).toBe(2);
  });

  it("makes an over-capacity document importable again", () => {
    const bad = withState(make(), { superficialDamage: 6, superficialWillpowerDamage: 5, humanityStains: 9 });
    expect(() => importCharacter(JSON.parse(JSON.stringify(bad)))).toThrow();
    expect(() => importCharacter(JSON.parse(JSON.stringify(clampToCapacity(bad))))).not.toThrow();
  });
});
