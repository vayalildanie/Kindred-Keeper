/**
 * The command line: parses what the player types into a command, and plans a dice
 * pool for the preview toast. Grammar (ported from docs/mockups/src/engine.js):
 *   [roll] <term> (+|- <term>)* [diff|vs|dc N]   a term is a number or a trait name
 *   rouse [n] · undo · reroll · wp reroll · hunger N|+N|-N · feed [n] · dmg|damage|heal N [sup|agg] [hp|wp]
 *   stain [±N] · humanity N · xp +N · help | ? · clear     (a leading "/" is ignored)
 * Trait names match exactly, by attribute abbreviation (str, dex, int …), or by a unique
 * prefix, ignoring case and spaces; they cover attributes, skills and listed disciplines.
 */
import { ATTRIBUTES, SKILLS, canonicalKey } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";

export type Command =
  | { kind: "roll"; pool: number; parts: { label: string; n: number }[]; difficulty: number | null }
  | { kind: "rouse"; count: number }
  | { kind: "undo" }
  /** Undo the last roll (a dice pool, Rouse check or Willpower re-roll) and run the same command again. */
  | { kind: "reroll" }
  /** V5 Willpower re-roll: up to 3 failed normal dice for 1 superficial Willpower. */
  | { kind: "wpReroll" }
  | { kind: "hunger"; set?: number; delta?: number }
  | { kind: "feed"; amount: number }
  | { kind: "damage" | "heal"; track: "health" | "willpower"; type: "superficial" | "aggravated"; amount: number }
  | { kind: "stain"; delta: number }
  | { kind: "humanity"; set: number }
  | { kind: "xp"; delta: number }
  | { kind: "help" }
  | { kind: "clear" }
  | { kind: "error"; message: string };

export interface PoolPlan {
  total: number;
  normal: number;
  hunger: number;
  parts: string[];
  difficulty: number | null;
}

export const HELP_LINES: readonly string[] = [
  "dex + stealth            roll a pool (short names work)",
  "cha + persuasion + 1 diff 3   add dice, set a difficulty",
  "6 diff 2                 roll a plain number of dice",
  "undo                     take back the last command (its receipt and changes)",
  "reroll                   undo the last roll (Rouse too) and roll it again",
  "wp reroll                spend Willpower to re-roll up to 3 failed normal dice",
  "rouse · rouse 2          Rouse check (1-5 raises Hunger)",
  "hunger 3 · hunger +1     set or change Hunger; feed lowers it",
  "dmg 2 · dmg 1 agg wp     damage Health (or Willpower)",
  "heal 1 · heal 1 agg      heal damage",
  "stain · humanity 6       add a stain, set Humanity",
  "xp +3                    add earned experience",
  "clear                    clear the receipts",
];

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
  return { pool: Math.max(1, pool), parts };
}

export function parseCommand(input: string, sheet: Sheet): Command | null {
  let s = input.trim().toLowerCase().replace(/^\//, "").trim();
  if (!s) return null;
  let m: RegExpMatchArray | null;
  if (s === "help" || s === "?") return { kind: "help" };
  if (s === "clear") return { kind: "clear" };
  if ((m = s.match(/^rouse(?:\s+([1-3]))?$/))) return { kind: "rouse", count: Number(m[1] ?? 1) };
  if (s === "undo") return { kind: "undo" };
  if (s === "reroll" || s === "re-roll") return { kind: "reroll" };
  if (/^(wp|willpower)\s+re-?roll$/.test(s)) return { kind: "wpReroll" };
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
  if ((m = s.match(/^xp\s+\+?(\d+)$/))) return { kind: "xp", delta: Number(m[1]) };

  s = s.replace(/^(roll|r)\s+/, "");
  let difficulty: number | null = null;
  if ((m = s.match(/\s*(?:diff|difficulty|vs|dc)\s*(\d+)$/))) {
    difficulty = Number(m[1]);
    s = s.slice(0, m.index);
  }
  try {
    return { kind: "roll", ...parsePool(s, sheet), difficulty };
  } catch (e) {
    if (e instanceof CommandError) return { kind: "error", message: e.message };
    throw e;
  }
}

/** The dice a typed roll would use, split into normal and Hunger dice; null if it is not a roll. */
export function planPool(input: string, sheet: Sheet): PoolPlan | null {
  const c = parseCommand(input, sheet);
  if (c === null || c.kind !== "roll") return null;
  const hunger = Math.min(sheet.tracking.hunger, c.pool);
  return { total: c.pool, normal: c.pool - hunger, hunger, parts: c.parts.map((p) => p.label), difficulty: c.difficulty };
}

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

/** Completes the last trait name typed when it is unique, e.g. "dex + stea" → "dex + stealth". */
export function completeLast(input: string, sheet: Sheet): string | null {
  const m = input.match(/^(.*?)([a-z][a-z _-]*)$/i);
  if (!m) return null;
  const w = canonicalKey(m[2]);
  if (!w) return null;
  const hits = traits(sheet).filter((t) => t.key.startsWith(w));
  if (hits.length !== 1 || hits[0].key === w) return null;
  return m[1] + hits[0].key.replace(/_/g, " ");
}
