/**
 * The document model, mirrored field by field from `kindred_progeny/models.py`
 * (declaration order, defaults, constraints and validators). The engine is validate.ts.
 */
import { ATTRIBUTES, SKILLS, THEMES, clanKey } from "./defaults";
import { isRecord, setKey, type JsonRecord } from "./python";
import {
  Count,
  INVALID,
  Rating,
  Ten,
  TrackSize,
  dict,
  dictOf,
  formatIssues,
  int,
  listOf,
  model,
  num,
  optional,
  rated,
  required,
  str,
  sub,
  text,
  union,
  type Field,
  type Issue,
  type ModelSpec,
} from "./validate";
import { CURRENT_VERSION } from "./version";

const RuleText: ModelSpec = { name: "RuleText", fields: { name: text(), text: text() } };

const PredatorType: ModelSpec = { name: "PredatorType", fields: { name: text(), summary: text() } };

const Specialty = model({ name: "Specialty", fields: { skill: required(str), name: required(str) } });

const Power = model({
  name: "Power",
  fields: {
    name: required(str),
    discipline: text(),
    level: rated(Rating, 0),
    dicePool: text(),
    rouseChecks: rated(Count, 0),
    cost: optional(str),
    summary: text(),
    description: text(),
    requiredTime: text(),
    ingredients: text(),
  },
  after: (power) => {
    if (power.cost === null) {
      const rouse = num(power, "rouseChecks");
      power.cost = rouse ? `${rouse} Rouse` : "Free";
    }
    return undefined;
  },
});

const Advantage = model({
  name: "Advantage",
  fields: {
    name: required(str),
    level: rated(Rating, 0),
    summary: text(),
    description: text(),
    levelDescriptions: dictOf(str),
  },
});

const Touchstone = model({
  name: "Touchstone",
  fields: { name: text(), description: text(), conviction: text() },
});

const Relationship = model({ name: "Relationship", fields: { name: text(), role: text(), note: text() } });

const Story: ModelSpec = {
  name: "Story",
  fields: {
    history: text(),
    appearance: text(),
    haven: text(),
    relationships: listOf(Relationship),
    tenets: text(),
    coterie: text(),
  },
};

const Purchase = model({ name: "Purchase", fields: { date: text(), bought: text(), cost: rated(Count, 0) } });

const Feeding = model({ name: "Feeding", fields: { night: text(), prey: text(), hunger: rated(Rating, 0) } });

const Advance: ModelSpec = {
  name: "Advance",
  fields: {
    xpTotal: rated(Count, 0),
    xpSpent: rated(Count, 0),
    xpAvailable: { ...optional(Count), exclude: true },
    xpLog: listOf(Purchase),
    planned: text(),
    inventory: text(),
    resonance: text(),
    feeding: listOf(Feeding),
    notes: text(),
  },
  after: (advance) => {
    const available = num(advance, "xpTotal") - num(advance, "xpSpent");
    if (available < 0) return "xpSpent cannot exceed xpTotal";
    if (advance.xpAvailable !== null && advance.xpAvailable !== available) {
      return "xpAvailable must equal xpTotal minus xpSpent";
    }
    return undefined;
  },
};

const Ephemeral: ModelSpec = {
  name: "Ephemeral",
  fields: {
    hunger: rated(Rating, 0),
    superficialDamage: rated(TrackSize, 0),
    aggravatedDamage: rated(TrackSize, 0),
    superficialWillpowerDamage: rated(TrackSize, 0),
    aggravatedWillpowerDamage: rated(TrackSize, 0),
    humanityStains: rated(Ten, 0),
  },
};

const CombatPools: ModelSpec = {
  name: "CombatPools",
  fields: {
    close: text("Str + Brawl / Wpn"),
    ranged: text("Dex + Firearms"),
    defense: text("Dex + Athletics"),
    alert: text("Wits + Awareness"),
  },
};

const Combat: ModelSpec = {
  name: "Combat",
  fields: { pools: sub(CombatPools), reference: text(), notes: text() },
};

const Powers: ModelSpec = { name: "Powers", fields: { notes: text(), groupHeadings: dictOf(str) } };

/** `fill_missing_keys`: defaults first, supplied keys override in place or follow. */
function withDefaults(keys: readonly string[], fallback: number): (input: unknown) => unknown {
  return (input) => {
    if (!isRecord(input)) return input;
    const out: JsonRecord = {};
    for (const key of keys) setKey(out, key, fallback);
    for (const [key, value] of Object.entries(input)) setKey(out, key, value);
    return out;
  };
}

function traitMap(keys: readonly string[], fallback: number): Field {
  return {
    v: dict(Rating),
    default: () => withDefaults(keys, fallback)({}),
    before: withDefaults(keys, fallback),
  };
}

const ruleText: Field = {
  ...sub(RuleText),
  before: (input) => (typeof input === "string" ? { text: input } : input),
};

const Character: ModelSpec = {
  name: "ProgenyDocument",
  fields: {
    version: {
      v: str,
      check: (value) => (value === CURRENT_VERSION ? undefined : `version must be ${CURRENT_VERSION}`),
    },
    sourceVersion: optional(union([["str", str], ["int", int()]])),
    name: text(),
    sheetNumber: text(),
    clan: text(),
    concept: text(),
    subtitle: optional(str),
    sect: text(),
    city: text(),
    sire: text(),
    player: text(),
    chronicle: text(),
    generation: { v: union([["int", int()], ["str", str]]), default: () => "" },
    bloodPotency: rated(Ten, 1),
    predatorType: sub(PredatorType),
    description: text(),
    attributes: traitMap(ATTRIBUTES, 1),
    skills: traitMap(SKILLS, 0),
    skillSpecialties: listOf(Specialty),
    disciplines: listOf(Power),
    disciplineLevels: dictOf(Rating),
    disciplineSummaries: dictOf(str),
    rituals: listOf(Power),
    ceremonies: listOf(Power),
    maxHealth: optional(TrackSize),
    willpower: optional(TrackSize),
    humanity: rated(Ten, 7),
    ephemeral: sub(Ephemeral),
    bane: ruleText,
    compulsion: ruleText,
    merits: listOf(Advantage),
    flaws: listOf(Advantage),
    convictions: listOf(str),
    touchstones: listOf(Touchstone),
    ambition: text(),
    desire: text(),
    powers: sub(Powers),
    story: sub(Story),
    advance: sub(Advance),
    combat: sub(Combat),
    theme: {
      ...optional(str),
      check: (value) =>
        value === null || THEMES.has(value as string)
          ? undefined
          : "theme must be noir, gothic, or one of the 16 clan-* themes",
    },
    text: dictOf(str),
  },
  after: (doc) => {
    const state = doc.ephemeral as JsonRecord;
    const attributes = doc.attributes as JsonRecord;
    // Explicit capacities count even when 0; otherwise derive them from attributes.
    const health = doc.maxHealth ?? num(attributes, "stamina") + 3;
    const willpower = doc.willpower ?? num(attributes, "composure") + num(attributes, "resolve");
    if (num(state, "superficialDamage") + num(state, "aggravatedDamage") > (health as number)) {
      return "Health damage exceeds maxHealth";
    }
    const willpowerDamage = num(state, "superficialWillpowerDamage") + num(state, "aggravatedWillpowerDamage");
    if (willpowerDamage > (willpower as number)) {
      return "Willpower damage exceeds willpower capacity";
    }
    if (num(state, "humanityStains") > 10 - num(doc, "humanity")) {
      return "humanityStains exceeds empty Humanity boxes";
    }
    if (doc.subtitle === null) {
      doc.subtitle = [doc.clan, doc.concept].filter((part) => part !== "").join(" · ");
    }
    if (doc.theme === null) {
      const candidate = `clan-${clanKey(doc.clan as string)}`;
      doc.theme = THEMES.has(candidate) ? candidate : "noir";
    }
    return undefined;
  },
};

const validateCharacter = model(Character);

/** Validate and normalize a current-version document; `issues` is empty on success. */
export function validateDocument(data: JsonRecord): { value: JsonRecord | undefined; issues: Issue[] } {
  const issues: Issue[] = [];
  const value = validateCharacter(data, [], issues);
  return { value: value === INVALID ? undefined : (value as JsonRecord), issues };
}

/** Python's `str(ValidationError)` for this model, without documentation URL lines. */
export function formatDocumentIssues(issues: readonly Issue[]): string {
  return formatIssues(Character.name, issues);
}
