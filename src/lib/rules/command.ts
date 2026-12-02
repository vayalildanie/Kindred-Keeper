/**
 * The command line: parses what the player types into a command, and plans a dice
 * pool for the preview toast. Grammar (ported from docs/mockups/src/engine.js):
 *   <term> (+|- <term>)* [diff|vs|dc N]   a term is a number or a trait name
 *   (<pool>) with "diff N" and "rouse [n]" (a reminder only) outside the brackets, before or after
 *   rouse [n] · undo · reroll · willpower [d d d] · hunger N|+N|-N · feed [n] · dmg|damage|heal N [sup|agg] [hp|wp]
 *   mend [1-3] · mend agg · rest [N] · rest agg · stain [±N] · humanity N · remorse · xp +N · help | ? · clear
 *   (a leading "/" is ignored; ";" chains commands, which the roll log splits and runs in turn)
 * Trait names match exactly, by attribute abbreviation (str, dex, int …), or by a unique
 * prefix, ignoring case and spaces; they cover attributes, skills and listed disciplines.
 */
import { ATTRIBUTES, SKILLS, canonicalKey } from "@/lib/sheet/names";
import { splitPool } from "./dice";
import type { Sheet } from "@/lib/sheet/types";

export type Command =
  /** `rouse`: Rouse checks the roll reminds the player to make (written beside a parenthesised pool); never rolled here. */
  | { kind: "roll"; pool: number; parts: { label: string; n: number }[]; difficulty: number | null; rouse?: number }
  | { kind: "rouse"; count: number }
  /** A Rouse die, then surge dice (by Blood Potency) waiting for the next dice-pool roll. */
  | { kind: "bloodsurge" }
  /** 1-3 Rouse checks, each healing superficial Health by Blood Potency; `agg`: 3 Rouse checks heal 1 aggravated Health. */
  | { kind: "mend"; count: number; agg?: true }
  /** Recover superficial Willpower: the higher of Composure or Resolve, or `amount`; `agg`: 1 aggravated Willpower. */
  | { kind: "rest"; amount: number | null; agg?: true }
  | { kind: "undo" }
  /** Undo the last roll (a dice pool, Rouse check or Willpower re-roll) and run the same command again, free. */
  | { kind: "reroll" }
  /** V5 Willpower re-roll: 1 superficial Willpower to re-roll up to 3 normal dice; `picks` are die numbers, null = automatic. */
  | { kind: "willpower"; picks: number[] | null }
  | { kind: "hunger"; set?: number; delta?: number }
  | { kind: "feed"; amount: number }
  | { kind: "damage" | "heal"; track: "health" | "willpower"; type: "superficial" | "aggravated"; amount: number }
  | { kind: "stain"; delta: number }
  | { kind: "humanity"; set: number }
  /** V5 Remorse check: one normal die per empty Humanity box (at least 1); a success clears the stains, none costs 1 Humanity. */
  | { kind: "remorse" }
  | { kind: "xp"; delta: number }
  | { kind: "help" }
  | { kind: "clear" }
  | { kind: "error"; message: string };

export interface PoolPlan {
  total: number;
  normal: number;
  hunger: number;
  /** Rouse checks the roll reminds the player to make (0: none). */
  rouse: number;
  /** Blood Surge dice in the pool, and how many of them are normal or Hunger dice. */
  surge: number;
  surgeNormal: number;
  surgeHunger: number;
  parts: string[];
  difficulty: number | null;
}

export const HELP_LINES: readonly string[] = [
  "dex · dex + stealth         roll a pool of traits and numbers, joined by + or - (short names work; Tab completes them)",
  "6 · roll 6                  roll a plain number of dice (the word roll is optional)",
  "dex + stealth diff 3        add a difficulty at the end (vs 3 and dc 3 work too)",
  "(brawl + resolve) diff 2    a pool in brackets, difficulty outside",
  "diff 2 (cha + persuasion)   ... the difficulty can come first",
  "(dex + stealth) rouse       roll, with a reminder that a Rouse check is needed",
  "rouse · r · rouse 2         Rouse check, up to 3 (1-5 raises Hunger)",
  "bloodsurge · bs             Rouse die; +dice by Blood Potency on your next roll",
  "willpower · wp              spend 1 Willpower: re-roll up to 3 failed normal dice",
  "willpower 2 5               ... or the normal dice numbered 2 and 5 on the receipt",
  "mend · mend 3               heal superficial Health with blood, up to 3 Rouse checks",
  "mend agg                    3 Rouse checks heal 1 aggravated Health (run it again to mend more)",
  "rest · rest 2               recover superficial Willpower by the higher of Composure or Resolve, or exactly 2",
  "rest agg                    recover 1 aggravated Willpower",
  "hunger 3 · hunger +1        set or change Hunger (0 to 5)",
  "feed · feed 2               lower Hunger by 1 (or 2)",
  "dmg 2 · dmg 1 agg wp        damage Health, or Willpower with wp (superficial unless agg)",
  "heal 1 · heal 1 agg wp      heal Health, or Willpower with wp",
  "stain · stain -1            add or remove a stain",
  "humanity 6                  set Humanity",
  "remorse                     a die per empty Humanity box: any success clears the stains, none costs 1 Humanity",
  "xp +3                       add earned experience, up to 100 (unlock editing first)",
  "undo · u                    take back the last command (its receipt and changes)",
  "reroll · rr                 roll the last roll again from the start, free (Rouse too)",
  "clear                       clear the receipts",
  "3; rouse; dmg 1             run several commands one after another, each with its own receipt",
  "help · ?                    this list",
];

/** Short names for commands: Enter runs them, Tab writes them out. One line per alias. */
export const ALIASES: Readonly<Record<string, string>> = {
  r: "rouse",
  rr: "reroll",
  u: "undo",
  wp: "willpower",
  bs: "bloodsurge",
};

/** Command words, for Tab completion of a single word. */
export const COMMAND_NAMES: readonly string[] = [
  "help", "clear", "rouse", "bloodsurge", "mend", "rest", "undo", "reroll", "willpower", "hunger", "feed", "damage", "heal", "stain", "humanity", "remorse", "xp",
];

/**
 * Replaces an alias in the first word ("wp 2 3" → "willpower 2 3"). "r" is only rouse on its own; "r dex" is not a
 * command and is refused like any other unknown input.
 */
export function expandAlias(input: string): string {
  const m = input.trim().match(/^(\/?)(\S+)(.*)$/);
  if (!m) return input;
  const word = m[2].toLowerCase();
  const full = ALIASES[word];
  if (full === undefined || (word === "r" && m[3].trim() !== "")) return input;
  return m[1] + full + m[3];
}

const ABBREVIATIONS: Record<string, string> = {
  str: "strength", dex: "dexterity", sta: "stamina", stam: "stamina",
  cha: "charisma", man: "manipulation", manip: "manipulation", com: "composure", comp: "composure",
  int: "intelligence", wit: "wits", res: "resolve",
};

const title = (key: string) => key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

interface Trait {
  key: string;
  label: string;
  dots: number;
}

function traits(sheet: Sheet): Trait[] {
  return [
    ...ATTRIBUTES.map((k) => ({ key: k, label: title(k), dots: sheet.attributes[k] })),
    ...SKILLS.map((k) => ({ key: k, label: title(k), dots: sheet.skills[k] })),
    ...sheet.disciplines.map((d) => ({ key: d.key, label: d.label, dots: d.dots })),
  ];
}

class CommandError extends Error {}

/** Largest pool the command line rolls (a typo like 9999999 would otherwise freeze the preview). */
const MAX_POOL = 30;
/** Most experience one `xp +N` adds. */
const MAX_XP = 100;

function resolve(word: string, all: Trait[]): Trait {
  const w = canonicalKey(word);
  const exact = all.find((t) => t.key === w);
  if (exact) return exact;
  const abbr = ABBREVIATIONS[w];
  if (abbr) return all.find((t) => t.key === abbr)!;
  const hits = all.filter((t) => t.key.startsWith(w));
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) throw new CommandError(`"${word.trim()}" could be ${hits.map((h) => h.key.replace(/_/g, " ")).join(" or ")}`);
  throw new CommandError(`I don't know "${word.trim()}"`);
}

function parsePool(expr: string, sheet: Sheet): { pool: number; parts: { label: string; n: number }[] } {
  const all = traits(sheet);
  const tokens = expr.replace(/\s*([+-])\s*/g, " $1 ").trim().split(/ (?=[+-] )/);
  let pool = 0;
  const parts: { label: string; n: number }[] = [];
  for (let tok of tokens) {
    tok = tok.trim();
    if (!tok) continue;
    let sign = 1;
    if (tok.startsWith("+ ")) tok = tok.slice(2);
    else if (tok.startsWith("- ")) {
      sign = -1;
      tok = tok.slice(2);
    }
    if (/^\d+$/.test(tok)) {
      pool += sign * Number(tok);
      parts.push({ label: `${sign < 0 ? "−" : "+"}${tok}`, n: sign * Number(tok) });
      continue;
    }
    const t = resolve(tok, all);
    pool += sign * t.dots;
    parts.push({ label: `${sign < 0 ? "−" : ""}${t.label} ${t.dots}`, n: sign * t.dots });
  }
  if (parts.length === 0) throw new CommandError("Nothing to roll");
  if (pool > MAX_POOL) throw new CommandError(`Pools stop at ${MAX_POOL} dice`);
  return { pool: Math.max(1, pool), parts };
}

/**
 * A pool in parentheses, with a difficulty and a Rouse reminder outside it, in any order:
 * "(brawl + resolve) diff 2", "diff 2 (cha + persuasion)", "rouse (dex + stealth)".
 */
function parseMarked(s: string, sheet: Sheet): Command {
  const opens = s.split("(").length - 1;
  if (opens !== s.split(")").length - 1) throw new CommandError("Close the parentheses");
  const m = s.match(/^([^()]*)\(([^()]*)\)([^()]*)$/);
  if (opens > 1 || !m) throw new CommandError("One pair of brackets, around the pool");
  let outside = `${m[1]} ${m[3]}`.trim();
  let difficulty: number | null = null;
  let rouse = 0;
  while (outside) {
    let w: RegExpMatchArray | null;
    if ((w = outside.match(/^(?:diff|difficulty|vs|dc)\s*(\d+)(?:\s+|$)/))) {
      if (difficulty !== null) throw new CommandError("Only one difficulty");
      difficulty = Number(w[1]);
    } else if ((w = outside.match(/^rouse(?:\s+(\d+))?(?:\s+|$)/))) {
      if (rouse > 0) throw new CommandError("Only one Rouse reminder");
      rouse = Number(w[1] ?? 1);
      if (rouse < 1 || rouse > 3) throw new CommandError("Rouse 1 to 3");
    } else throw new CommandError(`I don't know "${outside.split(/\s+/)[0]}"`);
    outside = outside.slice(w[0].length).trim();
  }
  const pool = parsePool(m[2], sheet);
  return rouse > 0 ? { kind: "roll", ...pool, difficulty, rouse } : { kind: "roll", ...pool, difficulty };
}

export function parseCommand(input: string, sheet: Sheet): Command | null {
  let s = expandAlias(input).trim().toLowerCase().replace(/^\//, "").trim();
  if (!s) return null;
  let m: RegExpMatchArray | null;
  if (s === "help" || s === "?") return { kind: "help" };
  if (s === "clear") return { kind: "clear" };
  if ((m = s.match(/^rouse(?:\s+([1-3]))?$/))) return { kind: "rouse", count: Number(m[1] ?? 1) };
  if (s === "undo") return { kind: "undo" };
  if (s === "bloodsurge" || s === "blood surge") return { kind: "bloodsurge" };
  if ((m = s.match(/^(mend|rest)\b.*\bagg(?:ravated)?\b/))) {
    const word = m[1] as "mend" | "rest";
    if (/^(mend|rest)\s+agg(?:ravated)?$/.test(s)) return word === "mend" ? { kind: "mend", count: 1, agg: true } : { kind: "rest", amount: null, agg: true };
    return { kind: "error", message: `${word} agg takes no number; run it again to ${word === "mend" ? "mend" : "recover"} more` };
  }
  if ((m = s.match(/^mend(?:\s+(\d+))?$/))) {
    const count = Number(m[1] ?? 1);
    return count >= 1 && count <= 3 ? { kind: "mend", count } : { kind: "error", message: "Mend 1 to 3 times" };
  }
  if ((m = s.match(/^rest(?:\s+(\d+))?$/))) {
    if (m[1] && Number(m[1]) < 1) return { kind: "error", message: "Rest at least 1" };
    return { kind: "rest", amount: m[1] ? Number(m[1]) : null };
  }
  if (s === "reroll" || s === "re-roll") return { kind: "reroll" };
  if ((m = s.match(/^willpower((?:[\s,]+\d+)*)$/))) {
    const picks = m[1].split(/[\s,]+/).filter(Boolean).map(Number);
    if (picks.length > 3) return { kind: "error", message: "Pick up to 3 dice" };
    return { kind: "willpower", picks: picks.length ? picks : null };
  }
  if ((m = s.match(/^hunger\s+([+-]?)(\d)$/))) {
    return m[1] ? { kind: "hunger", delta: (m[1] === "-" ? -1 : 1) * Number(m[2]) } : { kind: "hunger", set: Number(m[2]) };
  }
  if ((m = s.match(/^feed(?:\s+(\d))?$/))) return { kind: "feed", amount: Number(m[1] ?? 1) };
  if ((m = s.match(/^(dmg|damage|heal)\s+(\d+)(?:\s+(sup|superficial|agg|aggravated))?(?:\s+(hp|health|wp|willpower))?$/))) {
    return {
      kind: m[1] === "heal" ? "heal" : "damage",
      track: m[4]?.startsWith("w") ? "willpower" : "health",
      type: m[3]?.startsWith("a") ? "aggravated" : "superficial",
      amount: Number(m[2]),
    };
  }
  if ((m = s.match(/^stain(?:\s+([+-]?\d+))?$/))) return { kind: "stain", delta: m[1] ? Number(m[1]) : 1 };
  if ((m = s.match(/^humanity\s+(\d+)$/))) return { kind: "humanity", set: Number(m[1]) };
  if (s === "remorse") return { kind: "remorse" };
  if (/^remorse\b/.test(s)) return { kind: "error", message: "remorse takes no number" };
  if ((m = s.match(/^xp\s+\+?(\d+)$/))) {
    const delta = Number(m[1]);
    return delta > MAX_XP ? { kind: "error", message: `At most ${MAX_XP} experience at a time` } : { kind: "xp", delta };
  }

  s = s.replace(/^roll\s+/, "");
  try {
    if (/[()]/.test(s)) return parseMarked(s, sheet);
    let difficulty: number | null = null;
    if ((m = s.match(/\s*(?:diff|difficulty|vs|dc)\s*(\d+)$/))) {
      difficulty = Number(m[1]);
      s = s.slice(0, m.index);
    }
    return { kind: "roll", ...parsePool(s, sheet), difficulty };
  } catch (e) {
    if (e instanceof CommandError) return { kind: "error", message: e.message };
    throw e;
  }
}

/** The dice a typed roll would use, with any waiting Blood Surge dice; null if it is not a roll. */
/**
 * A line of chained commands ("3; rouse; dex") split into what comes before the part being typed ("3; rouse; ",
 * normalised to end in "; ") and that part ("dex"). A line with no ";" has an empty head.
 */
export function splitLast(input: string): { head: string; last: string } {
  const i = input.lastIndexOf(";");
  if (i < 0) return { head: "", last: input };
  return { head: `${input.slice(0, i).trimEnd()}; `, last: input.slice(i + 1).trimStart() };
}

/** The dice preview for the part being typed (after the last ";"); null when that part is not a roll. */
export function planPool(input: string, sheet: Sheet, surge = 0): PoolPlan | null {
  const c = parseCommand(splitLast(input).last, sheet);
  if (c === null || c.kind !== "roll") return null;
  const total = c.pool + surge;
  const split = splitPool(total, sheet.tracking.hunger, surge);
  const parts = c.parts.map((p) => p.label);
  return { total, ...split, surge, parts: surge > 0 ? [...parts, surgePart(surge)] : parts, difficulty: c.difficulty, rouse: c.rouse ?? 0 };
}

/**
 * The command line after tapping a trait: "dex" → "dex + stealth"; inside brackets the trait goes before the ")"
 * ("(dex) diff 2" → "(dex + stealth) diff 2"); after an open "(" it starts the pool ("(" → "(stealth").
 */
export function addTrait(command: string, name: string): string {
  const { head, last } = splitLast(command);
  if (head) return head + addTrait(last, name);
  const v = command.trim();
  const close = v.lastIndexOf(")");
  if (close >= 0) return addTrait(v.slice(0, close), name) + v.slice(close);
  if (!v || v.endsWith("(")) return v + name;
  return /[+-]$/.test(v) ? `${v} ${name}` : `${v} + ${name}`;
}

/** The reminder a roll carries when the player wrote a Rouse check beside it (owner's rule: never rolled for them). */
export const rouseReminder = (n: number) => (n === 1 ? "Rouse check needed: type rouse" : `${n} Rouse checks needed: type rouse ${n}`);

/** The pool line's name for Blood Surge dice. */
export const surgePart = (n: number) => `Blood Surge ${n}`;

const CHIP_POOLS = [
  "dex + stealth", "cha + persuasion", "man + subterfuge", "wits + awareness",
  "com + insight", "int + investigation", "res + occult", "str + brawl",
];

/** Four one-tap pools for phones: the character's best common pools. */
export function quickPools(sheet: Sheet): { label: string; command: string }[] {
  const scored = CHIP_POOLS.map((command) => {
    const c = parseCommand(command, sheet);
    const skill = c?.kind === "roll" ? c.parts[1].n : 0;
    const pool = c?.kind === "roll" ? c.pool : 0;
    return { command, label: command, skill, pool };
  });
  const withSkill = scored.filter((p) => p.skill > 0).sort((a, b) => b.pool - a.pool);
  const rest = scored.filter((p) => p.skill === 0);
  return [...withSkill, ...rest].slice(0, 4).map(({ label, command }) => ({ label, command }));
}

/**
 * Tab completion. A single word: an alias writes out its command ("wp" → "willpower"); otherwise a unique prefix
 * of a trait name, or of a command name when no trait fits ("wi" → "wits", "wil" → "willpower"). Several words: the last trait name ("dex + stea" →
 * "dex + stealth"). More name lists (merits, flaws) can join `singleWordSources` later.
 */
export function completeLast(input: string, sheet: Sheet): string | null {
  const { head, last } = splitLast(input);
  if (head) {
    const done = completeLast(last, sheet);
    return done === null ? null : head + done;
  }
  const one = input.trim().match(/^\/?([a-z][a-z _-]*)$/i);
  if (one && !/\s/.test(one[1].trim())) {
    const word = one[1].trim().toLowerCase();
    if (ALIASES[word] !== undefined) return ALIASES[word];
    const w = canonicalKey(word);
    // Traits first, so a pool's first word completes as it always did ("wi" → wits); commands only when no trait fits.
    for (const names of singleWordSources(sheet)) {
      const hits = names.filter((n) => n.startsWith(w));
      if (hits.length === 0) continue;
      return hits.length === 1 && hits[0] !== w ? hits[0].replace(/_/g, " ") : null;
    }
    return null;
  }
  const m = input.match(/^(.*?)([a-z][a-z _-]*)$/i);
  if (!m) return null;
  const w = canonicalKey(m[2]);
  if (!w) return null;
  const hits = traits(sheet).filter((t) => t.key.startsWith(w));
  if (hits.length !== 1 || hits[0].key === w) return null;
  return m[1] + hits[0].key.replace(/_/g, " ");
}

/** What a single word can complete to, in order of preference: the character's traits, then command names. */
function singleWordSources(sheet: Sheet): readonly (readonly string[])[] {
  return [traits(sheet).map((t) => t.key), COMMAND_NAMES];
}
