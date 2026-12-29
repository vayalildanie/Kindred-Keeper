import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_ALIASES,
  SKILL_ALIASES,
  advantageRollName,
  completePoolToken,
  disciplineRollName,
  expandSkillToken,
  resolvePoolTrait,
} from "@/lib/rules/aliases";
import { ATTRIBUTES, DISCIPLINES, SKILLS } from "@/lib/sheet/names";
import { readSheet } from "@/lib/sheet/read";
import type { Advantage, Sheet } from "@/lib/sheet/types";

function loadFixtureSheet(): Sheet {
  const raw = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");
  const r = readSheet(raw);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
}

const sheet = loadFixtureSheet();

describe("ATTRIBUTE_ALIASES and SKILL_ALIASES tables", () => {
  it("ATTRIBUTE_ALIASES has 9 entries in ATTRIBUTES order with unique 3-letter aliases", () => {
    expect(ATTRIBUTE_ALIASES).toHaveLength(9);
    expect(ATTRIBUTE_ALIASES.map((a) => a.key)).toEqual(ATTRIBUTES);
    expect(ATTRIBUTE_ALIASES.map((a) => a.alias)).toEqual([
      "str", "dex", "sta",
      "cha", "man", "com",
      "int", "wit", "res",
    ]);
    for (const entry of ATTRIBUTE_ALIASES) {
      expect(entry.minPrefix).toBe(3);
      expect(entry.alias).toHaveLength(3);
      expect(entry.label[0]).toBe(entry.label[0].toUpperCase());
    }
  });

  it("SKILL_ALIASES has 27 entries in SKILLS order with 4-letter collision-safe aliases and 23 3-letter aliases", () => {
    expect(SKILL_ALIASES).toHaveLength(27);
    expect(SKILL_ALIASES.map((s) => s.key)).toEqual(SKILLS);

    const fourLetter = SKILL_ALIASES.filter((s) => s.minPrefix === 4);
    expect(fourLetter).toEqual([
      { key: "intimidation", label: "Intimidation", alias: "inti", minPrefix: 4 },
      { key: "performance", label: "Performance", alias: "perf", minPrefix: 4 },
      { key: "persuasion", label: "Persuasion", alias: "pers", minPrefix: 4 },
      { key: "streetwise", label: "Streetwise", alias: "stre", minPrefix: 4 },
    ]);

    const threeLetter = SKILL_ALIASES.filter((s) => s.minPrefix === 3);
    expect(threeLetter).toHaveLength(23);
    for (const entry of threeLetter) {
      expect(entry.alias).toHaveLength(3);
    }

    const animalKen = SKILL_ALIASES.find((s) => s.key === "animal_ken");
    expect(animalKen).toEqual({
      key: "animal_ken",
      label: "Animal Ken",
      alias: "ani",
      minPrefix: 3,
    });
  });

  it("has zero alias collisions across all 9 attributes and 27 skills", () => {
    const allAliases = [...ATTRIBUTE_ALIASES, ...SKILL_ALIASES].map((e) => e.alias);
    expect(new Set(allAliases).size).toBe(36);
  });
});

describe("resolvePoolTrait", () => {
  it("resolves all 9 attributes by full name and 3-letter alias", () => {
    for (const entry of ATTRIBUTE_ALIASES) {
      const expected = {
        ok: true,
        trait: {
          key: entry.key,
          label: entry.label,
          dots: sheet.attributes[entry.key],
          kind: "attribute",
        },
      };
      expect(resolvePoolTrait(entry.key, sheet)).toEqual(expected);
      expect(resolvePoolTrait(`  ${entry.label.toUpperCase()}  `, sheet)).toEqual(expected);
      expect(resolvePoolTrait(entry.alias, sheet)).toEqual(expected);
    }
    expect(resolvePoolTrait("wit", sheet)).toMatchObject({ ok: true, trait: { key: "wits", label: "Wits", kind: "attribute" } });
    expect(resolvePoolTrait("com", sheet)).toMatchObject({ ok: true, trait: { key: "composure", label: "Composure", kind: "attribute" } });
    expect(resolvePoolTrait("int", sheet)).toMatchObject({ ok: true, trait: { key: "intelligence", label: "Intelligence", kind: "attribute" } });
    expect(resolvePoolTrait("str", sheet)).toMatchObject({ ok: true, trait: { key: "strength", label: "Strength", kind: "attribute" } });
  });

  it("rejects non-3-letter attribute prefixes in pool resolution", () => {
    for (const bad of ["wi", "st", "stren", "stam", "manip", "comp", "inte"]) {
      expect(resolvePoolTrait(bad, sheet)).toEqual({ ok: false, message: `I don't know "${bad}"` });
    }
  });

  it("resolves all 27 skills by full name, exact alias, and longer unambiguous prefixes", () => {
    for (const entry of SKILL_ALIASES) {
      const expected = {
        ok: true,
        trait: {
          key: entry.key,
          label: entry.label,
          dots: sheet.skills[entry.key],
          kind: "skill",
        },
      };
      expect(resolvePoolTrait(entry.key, sheet)).toEqual(expected);
      expect(resolvePoolTrait(entry.key.replace(/_/g, " "), sheet)).toEqual(expected);
      expect(resolvePoolTrait(entry.alias, sheet)).toEqual(expected);
    }

    expect(resolvePoolTrait("fire", sheet)).toMatchObject({ ok: true, trait: { key: "firearms", label: "Firearms", kind: "skill" } });
    expect(resolvePoolTrait("stea", sheet)).toMatchObject({ ok: true, trait: { key: "stealth", label: "Stealth", kind: "skill" } });
    expect(resolvePoolTrait("anim", sheet)).toMatchObject({ ok: true, trait: { key: "animal_ken", label: "Animal Ken", kind: "skill" } });
    expect(resolvePoolTrait("animal", sheet)).toMatchObject({ ok: true, trait: { key: "animal_ken", label: "Animal Ken", kind: "skill" } });
    expect(resolvePoolTrait("animal k", sheet)).toMatchObject({ ok: true, trait: { key: "animal_ken", label: "Animal Ken", kind: "skill" } });
    expect(resolvePoolTrait("inti", sheet)).toMatchObject({ ok: true, trait: { key: "intimidation", label: "Intimidation", kind: "skill" } });
    expect(resolvePoolTrait("perf", sheet)).toMatchObject({ ok: true, trait: { key: "performance", label: "Performance", kind: "skill" } });
    expect(resolvePoolTrait("pers", sheet)).toMatchObject({ ok: true, trait: { key: "persuasion", label: "Persuasion", kind: "skill" } });
    expect(resolvePoolTrait("stre", sheet)).toMatchObject({ ok: true, trait: { key: "streetwise", label: "Streetwise", kind: "skill" } });
  });

  it("rejects 1-2 letter prefixes, unknown traits, and colliding 3-letter 'per'", () => {
    expect(resolvePoolTrait("st", sheet)).toEqual({ ok: false, message: 'I don\'t know "st"' });
    expect(resolvePoolTrait("at", sheet)).toEqual({ ok: false, message: 'I don\'t know "at"' });
    expect(resolvePoolTrait("s", sheet)).toEqual({ ok: false, message: 'I don\'t know "s"' });
    expect(resolvePoolTrait("hacking", sheet)).toEqual({ ok: false, message: 'I don\'t know "hacking"' });
    expect(resolvePoolTrait("per", sheet)).toEqual({ ok: false, message: '"per" could be performance or persuasion' });
    expect(resolvePoolTrait(" PER ", sheet)).toEqual({ ok: false, message: '"per" could be performance or persuasion' });
  });

  it("resolves all 12 Disciplines ONLY by exact canonical name and rejects Discipline prefixes", () => {
    for (const key of DISCIPLINES) {
      const disc = sheet.disciplines.find((d) => d.key === key)!;
      const spaced = key.replace(/_/g, " ");
      expect(resolvePoolTrait(spaced, sheet)).toEqual({
        ok: true,
        trait: {
          key,
          label: disc.label,
          dots: disc.dots,
          kind: "discipline",
        },
      });
      expect(resolvePoolTrait(key, sheet)).toEqual({
        ok: true,
        trait: {
          key,
          label: disc.label,
          dots: disc.dots,
          kind: "discipline",
        },
      });
    }

    expect(resolvePoolTrait("Thin-blood Alchemy", sheet)).toMatchObject({
      ok: true,
      trait: { key: "thin_blood_alchemy", label: "Thin-blood Alchemy", kind: "discipline" },
    });
    expect(resolvePoolTrait("blood sorcery", sheet)).toMatchObject({
      ok: true,
      trait: { key: "blood_sorcery", label: "Blood Sorcery", kind: "discipline" },
    });

    for (const prefix of ["dom", "aus", "pres", "blood", "cel", "for", "obf", "obl", "pot", "pro", "thin", "animalis"]) {
      expect(resolvePoolTrait(prefix, sheet)).toEqual({ ok: false, message: `I don't know "${prefix}"` });
    }
  });
});

describe("expandSkillToken", () => {
  it("expands skill aliases and prefixes on ',', ')', and ' '", () => {
    expect(expandSkillToken("ath", ",")).toBe("athletics");
    expect(expandSkillToken("fire", ")")).toBe("firearms");
    expect(expandSkillToken("inti", " ")).toBe("intimidation");
    expect(expandSkillToken("ani", " ")).toBe("animal ken");
    expect(expandSkillToken(" ste", ")")).toBe("stealth");
    expect(expandSkillToken("STRE", ",")).toBe("streetwise");
    expect(expandSkillToken("perf", ",")).toBe("performance");
    expect(expandSkillToken("pers", ")")).toBe("persuasion");

    for (const entry of SKILL_ALIASES) {
      const expected = entry.key.replace(/_/g, " ");
      expect(expandSkillToken(entry.alias, ",")).toBe(expected);
      expect(expandSkillToken(entry.alias, ")")).toBe(expected);
      expect(expandSkillToken(entry.alias, " ")).toBe(expected);
    }
  });

  it("returns null for 3-letter attributes, complete skills, Disciplines, colliding 'per', and 1-2 letter tokens", () => {
    for (const attr of ATTRIBUTE_ALIASES) {
      expect(expandSkillToken(attr.alias, ",")).toBeNull();
      expect(expandSkillToken(attr.alias, ")")).toBeNull();
      expect(expandSkillToken(attr.alias, " ")).toBeNull();
      expect(expandSkillToken(attr.key, ",")).toBeNull();
    }

    for (const complete of ["stealth", "animal ken", "animal_ken", "Animal Ken", "intimidation"]) {
      expect(expandSkillToken(complete, ",")).toBeNull();
      expect(expandSkillToken(complete, ")")).toBeNull();
      expect(expandSkillToken(complete, " ")).toBeNull();
    }

    for (const disc of ["dominate", "animalism", "aus", "dom", "pres", "blood sorcery"]) {
      expect(expandSkillToken(disc, ",")).toBeNull();
      expect(expandSkillToken(disc, ")")).toBeNull();
      expect(expandSkillToken(disc, " ")).toBeNull();
    }

    for (const invalid of ["per", "st", "at", "s", "", "   ", "-2", "+1"]) {
      expect(expandSkillToken(invalid, ",")).toBeNull();
      expect(expandSkillToken(invalid, ")")).toBeNull();
      expect(expandSkillToken(invalid, " ")).toBeNull();
    }
  });

  it("Review Focus 1: does not expand 'animal' on Space, but expands 'animal' on ',' and ')'", () => {
    expect(expandSkillToken("animal", " ")).toBeNull();
    expect(expandSkillToken(" Animal", " ")).toBeNull();
    expect(expandSkillToken("animal", ",")).toBe("animal ken");
    expect(expandSkillToken("animal", ")")).toBe("animal ken");
    expect(expandSkillToken("ani", " ")).toBe("animal ken");
    expect(expandSkillToken("anim", " ")).toBe("animal ken");
    expect(expandSkillToken("anima", " ")).toBe("animal ken");
  });
});

describe("completePoolToken", () => {
  it("completes attributes from 3-letter aliases and unique >= 2-letter prefixes", () => {
    for (const attr of ATTRIBUTE_ALIASES) {
      expect(completePoolToken(attr.alias)).toBe(attr.key);
    }
    expect(completePoolToken("dex")).toBe("dexterity");
    expect(completePoolToken("wi")).toBe("wits");
    expect(completePoolToken("re")).toBe("resolve");
    expect(completePoolToken("de")).toBe("dexterity");
    expect(completePoolToken("ch")).toBe("charisma");
    expect(completePoolToken("ma")).toBe("manipulation");
    expect(completePoolToken("co")).toBe("composure");
    expect(completePoolToken("stren")).toBe("strength");
    expect(completePoolToken("inte")).toBe("intelligence");
  });

  it("completes all 27 skills meeting minPrefix", () => {
    for (const skill of SKILL_ALIASES) {
      expect(completePoolToken(skill.alias)).toBe(skill.key.replace(/_/g, " "));
    }
    expect(completePoolToken("ste")).toBe("stealth");
    expect(completePoolToken("inti")).toBe("intimidation");
    expect(completePoolToken("fire")).toBe("firearms");
    expect(completePoolToken("anim")).toBe("animal ken");
    expect(completePoolToken("animal")).toBe("animal ken");
    expect(completePoolToken("stre")).toBe("streetwise");
  });

  it("returns null for Disciplines, already-complete traits, and ambiguous or too-short tokens", () => {
    for (const disc of ["dom", "dominate", "aus", "auspex", "pres", "presence", "blood", "blood sorcery", "animalism"]) {
      expect(completePoolToken(disc)).toBeNull();
    }
    for (const complete of ["dexterity", "wits", "stealth", "animal ken", "intimidation"]) {
      expect(completePoolToken(complete)).toBeNull();
    }
    for (const bad of ["per", "st", "in", "at", "s", "", "   ", "+2"]) {
      expect(completePoolToken(bad)).toBeNull();
    }
  });
});

describe("disciplineRollName: what a tap on a Discipline writes (1.14)", () => {
  const homemade = (label: string, key: string) => {
    const d = { ...sheet.disciplines[0], key, label, dots: 2 };
    return disciplineRollName(d, { ...sheet, disciplines: [...sheet.disciplines, d] });
  };
  it("the name in small letters, as the roll line reads it", () => {
    const of = (key: string) => disciplineRollName(sheet.disciplines.find((d) => d.key === key)!, sheet);
    expect(of("presence")).toBe("presence");
    expect(of("blood_sorcery")).toBe("blood sorcery");
    expect(of("thin_blood_alchemy")).toBe("thin-blood alchemy");
    expect(homemade("Bardo", "bardo")).toBe("bardo");
  });
  it("null when the roll line would read something else", () => {
    expect(homemade("Awareness", "awareness")).toBeNull();
    for (const label of ["Fire, Walk", "Fire (Walk)", "Fire + Walk", "Fire; Walk"]) expect(homemade(label, "fire_walk")).toBeNull();
  });
});

type Lists = Partial<Record<"merits" | "backgrounds" | "loresheets" | "flaws", Record<string, number>>>;
/** The fixture's sheet with only these advantages and flaws. */
function withLists(lists: Lists): Sheet {
  const of = (o: Record<string, number> = {}): Advantage[] => Object.entries(o).map(([name, dots]) => ({ name, dots, from: null, note: null }));
  return { ...sheet, merits: of(lists.merits), backgrounds: of(lists.backgrounds), loresheets: of(lists.loresheets), flaws: of(lists.flaws) };
}
const read = (word: string, sh: Sheet) => {
  const r = resolvePoolTrait(word, sh);
  return r.ok ? `${r.trait.kind}: ${r.trait.label} ${r.trait.dots}` : r.message;
};

describe("advantages and flaws in a pool (1.14 patch)", () => {
  const full = withLists({
    merits: { "Iron Gullet": 3 },
    backgrounds: { Haven: 2 },
    loresheets: { "Week of Nightmares": 1 },
    flaws: { "Prey Exclusion (Mortals)": 1 },
  });
  it.each([
    ["haven", "advantage: Haven 2"],
    ["HAVEN", "advantage: Haven 2"],
    ["iron gullet", "advantage: Iron Gullet 3"],
    ["iron-gullet", "advantage: Iron Gullet 3"],
    ["week of nightmares", "advantage: Week of Nightmares 1"],
    ["prey exclusion", "flaw: Prey Exclusion (Mortals) 1"],
    ["hav", 'I don\'t know "hav"'],
    ["prey exclusion mortals", 'I don\'t know "prey exclusion mortals"'],
    ["mortals", 'I don\'t know "mortals"'],
  ])("%s", (word, says) => expect(read(word, full)).toBe(says));

  it("an older meaning wins", () => {
    const sh = withLists({ merits: { Occult: 4, Str: 4, Presence: 4 } });
    expect(read("occult", sh)).toBe(`skill: Occult ${sheet.skills.occult}`);
    expect(read("str", sh)).toBe(`attribute: Strength ${sheet.attributes.strength}`);
    expect(read("presence", sh)).toMatch(/^discipline: Presence/);
  });

  it.each(["-haven", "- haven", "-prey exclusion", "-iron gullet"])("a minus before a name is refused, not ignored: %s", (word) => {
    expect(read(word, full)).toBe(`I don't know "${word}"`);
  });
  it.each(["- 3", "3-", "3"])("a name that is only a number never joins: %s", (word) => {
    expect(read(word, withLists({ merits: { "3": 2 } }))).toBe(`I don't know "${word}"`);
  });
  it("brackets inside brackets, and one never closed, are still a note", () => {
    expect(read("contacts", withLists({ backgrounds: { "Contacts (Police (NYPD))": 2 } }))).toBe("advantage: Contacts (Police (NYPD)) 2");
    expect(read("allies", withLists({ backgrounds: { "Allies (Paris": 1 } }))).toBe("advantage: Allies (Paris 1");
  });

  it("two spellings: the standard one, whichever comes first", () => {
    expect(read("haven", withLists({ backgrounds: { haven: 1, Haven: 2 } }))).toBe("advantage: Haven 2");
    expect(read("haven", withLists({ backgrounds: { Haven: 2, haven: 1 } }))).toBe("advantage: Haven 2");
    expect(read("iron gullet", withLists({ merits: { "Iron-Gullet": 1, "Iron Gullet": 3 } }))).toBe("advantage: Iron Gullet 3");
    // A hyphen inside the brackets is part of the note, not of the spelling.
    expect(read("mask", withLists({ merits: { mask: 1, "Mask (half-made)": 2 } }))).toBe("advantage: Mask (half-made) 2");
  });
  it("otherwise the first listed: merits, backgrounds, loresheets, flaws", () => {
    expect(read("haven", withLists({ merits: { haven: 1 }, backgrounds: { haven: 2 } }))).toBe("advantage: haven 1");
    expect(read("contacts", withLists({ backgrounds: { "Contacts (Police)": 1, "Contacts (Press)": 2 } }))).toBe("advantage: Contacts (Police) 1");
  });
});

describe("advantageRollName: what a tap on an advantage or flaw writes (1.14 patch)", () => {
  /** What each entry on the sheet writes, by name. */
  const names = (lists: Lists) => {
    const sh = withLists(lists);
    return Object.fromEntries([...sh.merits, ...sh.backgrounds, ...sh.loresheets, ...sh.flaws].map((a) => [a.name, advantageRollName(a, sh)]));
  };
  it("its name in small letters, without what is in brackets", () => {
    expect(names({ backgrounds: { Haven: 2, "Fame, Local; Old + New": 1, "Allies (Police) in Paris": 1 }, flaws: { "Prey Exclusion (Mortals)": 1 } })).toEqual({
      Haven: "haven",
      "Fame, Local; Old + New": "fame local old new",
      "Allies (Police) in Paris": "allies in paris",
      "Prey Exclusion (Mortals)": "prey exclusion",
    });
  });
  it("its number when another entry holds the name, less for a flaw", () => {
    expect(names({ backgrounds: { haven: 1, Haven: 2 } })).toEqual({ haven: "1", Haven: "haven" });
    expect(names({ backgrounds: { "Contacts (Police)": 1, "Contacts (Press)": 2 } })).toEqual({ "Contacts (Police)": "contacts", "Contacts (Press)": "2" });
    expect(names({ flaws: { "Prey Exclusion (Mortals)": 1, "Prey Exclusion (Locals)": 1 } })).toEqual({
      "Prey Exclusion (Mortals)": "prey exclusion",
      "Prey Exclusion (Locals)": "-1",
    });
  });
  it("tells apart the same name and dots in two lists", () => {
    const sh = withLists({ merits: { Mask: 1 }, flaws: { Mask: 1 } });
    expect(advantageRollName(sh.merits[0], sh)).toBe("mask");
    expect(advantageRollName(sh.flaws[0], sh)).toBe("-1");
  });
  it("null when it has no dots, no name to type, or the line would read something else", () => {
    expect(names({ merits: { Haven: 0, Occult: 2, Str: 2, "3": 2, "+": 2, "(Mortals)": 2 } })).toEqual({ Haven: null, Occult: null, Str: null, "3": null, "+": null, "(Mortals)": null });
  });
});
