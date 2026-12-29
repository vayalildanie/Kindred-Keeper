/**
 * The command line: parses what the player types into a command, and plans a dice
 * pool for the preview toast. Grammar (v1.07):
 *   (<term>, <term>, ...) [modifier (+ modifier)*]   a term is a trait/discipline name or signed/unsigned integer
 *   modifiers after ): diff|difficulty|vs|dc N · specialty · bs|blood surge|bloodsurge · rouse [1-3] (reminder only)
 *   rouse [n] · undo · redo · reroll · willpower [d d d] · hunger N|+N|-N · feed [n] · dmg|damage N [sup|agg] [hp|wp]
 *   mend [1-3] · mend agg · rest [N] · rest agg · stain [±N] · humanity N · remorse · xp +N · help | ? · clear
 *   (a leading "/" is ignored; ";" chains commands, which the roll log splits and runs in turn)
 */
import type { Sheet } from "@/lib/sheet/types";
import { completePoolToken, resolvePoolTrait } from "./aliases";
import { surgeDice } from "./blood-surge";
import { splitPool } from "./dice";

export type Command =
  /** `rouse`: Rouse checks the roll reminds the player to make (written beside a parenthesised pool); never rolled here. */
  | {
      kind: "roll";
      pool: number;
      parts: { label: string; n: number }[];
      difficulty: number | null;
      rouse?: number;
      specialty?: string[];
      bloodSurge?: true;
    }
  | { kind: "rouse"; count: number }
  /** A Rouse die, then surge dice (by Blood Potency) waiting for the next dice-pool roll. */
  | { kind: "bloodsurge" }
  /** 1-3 Rouse checks, each healing superficial Health by Blood Potency; `agg`: 3 Rouse checks heal 1 aggravated Health. */
  | { kind: "mend"; count: number; agg?: true }
  /** Recover superficial Willpower: the higher of Composure or Resolve, or `amount`; `agg`: 1 aggravated Willpower. */
  | { kind: "rest"; amount: number | null; agg?: true }
  | { kind: "undo" }
  | { kind: "redo" }
  /** Undo the last roll (a dice pool, Rouse check or Willpower re-roll) and run the same command again, free. */
  | { kind: "reroll" }
  /** V5 Willpower re-roll: 1 superficial Willpower to re-roll up to 3 normal dice; `picks` are die numbers, null = automatic. */
  | { kind: "willpower"; picks: number[] | null }
  | { kind: "hunger"; set?: number; delta?: number }
  | { kind: "feed"; amount: number }
  | { kind: "damage"; track: "health" | "willpower"; type: "superficial" | "aggravated"; amount: number }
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
  /** True when Blood Surge dice come from an inline `bs` modifier rather than an already-waiting standalone surge. */
  inlineSurge: boolean;
  parts: string[];
  difficulty: number | null;
}

const helpLine = (cmd: string, desc: string): string => `${cmd.padEnd(40, " ")}${desc}`;

export const HELP_LINES: readonly string[] = [
  helpLine("(dex, stealth) · (6)", "roll a pool of traits and numbers in brackets, separated by commas"),
  helpLine("(dex, stealth, -2) diff 3", "add modifiers after ): diff N (or vs N, dc N) sets the difficulty"),
  helpLine("(dex, stealth) specialty + bs + diff 2", "join modifiers with +: specialty (+1 die), inline bs, diff, rouse"),
  helpLine("(dex, stealth) rouse", "roll, with a reminder that a Rouse check is needed"),
  helpLine("rouse · r · rouse 2", "Rouse check, up to 3 (1-5 raises Hunger)"),
  helpLine("bloodsurge · bs", "Rouse die; +dice by Blood Potency on your next roll (or inline after ))"),
  helpLine("willpower · wp", "spend 1 Willpower: re-roll up to 3 failed normal dice"),
  helpLine("willpower 2 4 6", "... or choose up to 3 normal dice by their numbers on the receipt"),
  helpLine("mend · mend 3", "heal superficial Health with blood, up to 3 Rouse checks"),
  helpLine("mend agg", "3 Rouse checks heal 1 aggravated Health (run it again to mend more)"),
  helpLine("rest · rest 2", "recover superficial Willpower by the higher of Composure or Resolve, or exactly 2"),
  helpLine("rest agg", "recover 1 aggravated Willpower"),
  helpLine("hunger 3 · hunger +1", "set or change Hunger (0 to 5)"),
  helpLine("feed · feed 2", "lower Hunger by 1 (or 2)"),
  helpLine("dmg 2 · dmg 1 agg wp", "damage Health, or Willpower with wp (superficial unless agg)"),
  helpLine("stain · stain -1", "add or remove a stain"),
  helpLine("humanity 6", "set Humanity"),
  helpLine("remorse", "a die per empty Humanity box: any success clears the stains, none costs 1 Humanity"),
  helpLine("xp +3", "add earned experience, up to 100 at a time"),
  helpLine("undo · u", "take back the last command (its receipt and changes)"),
  helpLine("redo", "restore what undo just took back, keeping the exact same dice"),
  helpLine("reroll · rr", "roll the last roll again from the start, free (Rouse too)"),
  helpLine("clear", "clear the receipts"),
  helpLine("(3); rouse; dmg 1", "run several commands one after another, each with its own receipt"),
  helpLine("help · ?", "this list"),
];

/** Short names for commands: Enter runs them, Tab writes them out. One line per alias. */
export const ALIASES: Readonly<Record<string, string>> = {
  r: "rouse",
  rr: "reroll",
  u: "undo",
  wp: "willpower",
  bs: "bloodsurge",
};

/** Command words, for Tab completion of a single word outside parentheses. */
export const COMMAND_NAMES: readonly string[] = [
  "help", "clear", "rouse", "bloodsurge", "mend", "rest", "undo", "redo", "reroll", "willpower", "hunger", "feed", "damage", "stain", "humanity", "remorse", "xp",
];

/**
 * Replaces an alias in the first word ("wp 2 3" → "willpower 2 3"). "r" is only rouse on its own; "r (dex)" is not a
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

class CommandError extends Error {}

/** Largest pool the command line rolls (a typo like 9999999 would otherwise freeze the preview). */
const MAX_POOL = 30;
/** Most experience one `xp +N` adds. */
const MAX_XP = 100;

function parsePool(
  inner: string,
  sheet: Sheet,
): { rawPool: number; parts: { label: string; n: number }[]; skillKeys: string[] } {
  if (!inner.trim()) throw new CommandError("Nothing to roll");
  const slots = inner.split(",");
  let rawPool = 0;
  const parts: { label: string; n: number }[] = [];
  const skillKeys: string[] = [];
  for (const raw of slots) {
    const tok = raw.trim();
    if (!tok) throw new CommandError("Empty item in pool");
    if (/^[+-]?\d+$/.test(tok)) {
      const n = Number(tok);
      rawPool += n;
      parts.push({ label: n < 0 ? `−${Math.abs(n)}` : `+${n}`, n });
      continue;
    }
    if (tok.includes("+")) {
      throw new CommandError("Separate pool traits with commas, e.g. (dex, stealth)");
    }
    const res = resolvePoolTrait(tok, sheet);
    if (!res.ok) throw new CommandError(res.message);
    const t = res.trait;
    // A flaw is a penalty; parseMarked keeps the pool at 1 die or more.
    const n = t.kind === "flaw" ? -t.dots : t.dots;
    rawPool += n;
    parts.push({ label: `${t.label} ${n < 0 ? "−" : ""}${t.dots}`, n });
    if (t.kind === "skill") skillKeys.push(t.key);
  }
  return { rawPool, parts, skillKeys };
}

const MOD_HEAD = /^(?:(?:diff|difficulty|vs|dc)\s*\d+|specialty|blood\s+surge|bloodsurge|bs|rouse(?:\s+\d+)?)\b/;
const MOD_KEYWORD = /^(?:diff|difficulty|vs|dc|specialty|blood\s+surge|bloodsurge|bs|rouse)\b/;

/**
 * A comma-separated pool in parentheses, with `+`-separated modifiers after `)`:
 * "(dex, stealth) diff 2", "(cha, persuasion) specialty + bs + diff 2", "(dex, stealth) rouse".
 */
function parseMarked(s: string, sheet: Sheet): Command {
  const opens = s.split("(").length - 1;
  const closes = s.split(")").length - 1;
  if (opens !== closes) throw new CommandError("Close the parentheses");
  const m = s.match(/^([^()]*)\(([^()]*)\)([^()]*)$/);
  if (opens > 1 || !m) {
    throw new CommandError(opens > 1 ? "One pair of brackets, around the pool" : "Close the parentheses");
  }
  if (m[1].trim() !== "") {
    throw new CommandError("Put modifiers after the parentheses, e.g. (dex, stealth) diff 3");
  }

  const { rawPool: basePool, parts, skillKeys } = parsePool(m[2], sheet);

  let difficulty: number | null = null;
  let rouse = 0;
  let wantSpecialty = false;
  let bloodSurge = false;

  const after = m[3].trim();
  if (after !== "") {
    for (const rawSeg of after.split("+")) {
      const seg = rawSeg.trim().replace(/\s+/g, " ");
      if (!seg) throw new CommandError('Expected a modifier after "+"');

      let w: RegExpMatchArray | null;
      if ((w = seg.match(/^(?:diff|difficulty|vs|dc)\s*(\d+)$/))) {
        if (difficulty !== null) throw new CommandError("Only one difficulty");
        difficulty = Number(w[1]);
      } else if (seg === "specialty") {
        if (wantSpecialty) throw new CommandError("Only one specialty");
        wantSpecialty = true;
      } else if (seg === "bs" || seg === "bloodsurge" || seg === "blood surge") {
        if (bloodSurge) throw new CommandError("Only one Blood Surge");
        bloodSurge = true;
      } else if ((w = seg.match(/^rouse(?:\s+(\d+))?$/))) {
        if (rouse > 0) throw new CommandError("Only one Rouse reminder");
        const n = Number(w[1] ?? 1);
        if (n < 1 || n > 3) throw new CommandError("Rouse 1 to 3");
        rouse = n;
      } else {
        const head = seg.match(MOD_HEAD);
        if (head) {
          const rest = seg.slice(head[0].length).trim();
          if (MOD_KEYWORD.test(rest)) {
            throw new CommandError('Separate modifiers with "+", e.g. bs + diff 2');
          }
          throw new CommandError(`I don't know "${rest.split(/\s+/)[0]}"`);
        }
        if (/^(?:diff|difficulty|vs|dc)\b/.test(seg)) {
          throw new CommandError("Difficulty needs a number, e.g. diff 3");
        }
        throw new CommandError(`I don't know "${seg.split(/\s+/)[0]}"`);
      }
    }
  }

  let rawPool = basePool;
  let specialtyNames: string[] | undefined;
  if (wantSpecialty) {
    const names: string[] = [];
    for (const k of skillKeys) {
      for (const sp of sheet.specialties[k] ?? []) {
        const trimmed = sp.trim();
        if (trimmed && !names.includes(trimmed)) names.push(trimmed);
      }
    }
    if (names.length === 0) {
      throw new CommandError("None of the skills in this pool have a specialty");
    }
    rawPool += 1;
    parts.push({
      label: names.length === 1 ? `Specialty (${names[0]}) +1` : "Specialty +1",
      n: 1,
    });
    specialtyNames = names;
  }

  if (rawPool > MAX_POOL) throw new CommandError(`Pools stop at ${MAX_POOL} dice`);

  const cmd: Extract<Command, { kind: "roll" }> = {
    kind: "roll",
    pool: Math.max(1, rawPool),
    parts,
    difficulty,
  };
  if (rouse > 0) cmd.rouse = rouse;
  if (specialtyNames) cmd.specialty = specialtyNames;
  if (bloodSurge) cmd.bloodSurge = true;
  return cmd;
}

export function parseCommand(input: string, sheet: Sheet): Command | null {
  const s = expandAlias(input).trim().toLowerCase().replace(/^\//, "").trim();
  if (!s) return null;
  let m: RegExpMatchArray | null;
  if (s === "help" || s === "?") return { kind: "help" };
  if (s === "clear") return { kind: "clear" };
  if ((m = s.match(/^rouse(?:\s+([1-3]))?$/))) return { kind: "rouse", count: Number(m[1] ?? 1) };
  if (s === "undo") return { kind: "undo" };
  if (s === "redo") return { kind: "redo" };
  if (s === "bloodsurge" || s === "blood surge") return { kind: "bloodsurge" };
  if ((m = s.match(/^(mend|rest)\b.*\bagg(?:ravated)?\b/))) {
    const word = m[1] as "mend" | "rest";
    if (/^(mend|rest)\s+agg(?:ravated)?$/.test(s)) {
      return word === "mend" ? { kind: "mend", count: 1, agg: true } : { kind: "rest", amount: null, agg: true };
    }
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
  if ((m = s.match(/^(dmg|damage)\s+(\d+)(?:\s+(sup|superficial|agg|aggravated))?(?:\s+(hp|health|wp|willpower))?$/))) {
    return {
      kind: "damage",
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

  if (!/[()]/.test(s)) {
    return { kind: "error", message: "Put dice pools in parentheses, e.g. (dex, stealth)" };
  }
  try {
    return parseMarked(s, sheet);
  } catch (e) {
    if (e instanceof CommandError) return { kind: "error", message: e.message };
    throw e;
  }
}

/**
 * A line of chained commands ("(3); rouse; (dex)") split into what comes before the part being typed ("(3); rouse; ",
 * normalised to end in "; ") and that part ("(dex)"). A line with no ";" has an empty head.
 */
export function splitLast(input: string): { head: string; last: string } {
  const i = input.lastIndexOf(";");
  if (i < 0) return { head: "", last: input };
  return { head: `${input.slice(0, i).trimEnd()}; `, last: input.slice(i + 1).trimStart() };
}

/**
 * The dice preview for the part being typed (after the last ";"); null when that part is not a valid parenthesised roll.
 * An empty pool with a difficulty ("() diff 1", what the Diff chip starts with) is a plan with `total: 0`.
 */
export function planPool(input: string, sheet: Sheet, surge = 0): PoolPlan | null {
  const last = splitLast(input).last.trim();
  const m = last.match(/^([^()]*)\(([^()]*)\)([^()]*)$/);
  if (!m) return null;
  const cleanInner = /[^,\s]\s*,\s*$/.test(m[2]) ? m[2].replace(/,\s*$/, "") : m[2];
  const cleanAfter = /[^+\s]\s*\+\s*$/.test(m[3]) ? m[3].replace(/\+\s*$/, "") : m[3];
  const empty = cleanInner.trim() === "";
  const c = parseCommand(`${m[1]}(${empty ? "0" : cleanInner})${cleanAfter}`, sheet);
  if (c === null || c.kind !== "roll") return null;
  if (c.bloodSurge && surge > 0) return null;
  if (empty) {
    if (c.difficulty === null) return null;
    const none = { total: 0, normal: 0, hunger: 0, surge: 0, surgeNormal: 0, surgeHunger: 0, inlineSurge: false, parts: [] };
    return { ...none, difficulty: c.difficulty, rouse: c.rouse ?? 0 };
  }

  const inlineSurge = Boolean(c.bloodSurge && surge === 0);
  const effectiveSurge = inlineSurge ? surgeDice(sheet.bloodPotency) : surge;
  const total = c.pool + effectiveSurge;
  const split = splitPool(total, sheet.tracking.hunger, effectiveSurge);
  const baseParts = c.parts.map((p) => p.label);
  const parts = effectiveSurge > 0 ? [...baseParts, surgePart(effectiveSurge)] : baseParts;
  return {
    total,
    ...split,
    surge: effectiveSurge,
    inlineSurge,
    parts,
    difficulty: c.difficulty,
    rouse: c.rouse ?? 0,
  };
}

/** A line that is just a Willpower command, with or without die numbers ("wp", "willpower 2 3,"). */
export function isWillpowerLine(line: string): boolean {
  return /^\s*\/?(?:willpower|wp)(?:[\s,]+\d+)*[\s,]*$/i.test(line);
}

/**
 * The command line after tapping a trait: "" → "(dexterity)", "()" → "(dexterity)",
 * "(dexterity) diff 2" → "(dexterity, stealth) diff 2".
 */
export function addTrait(command: string, name: string): string {
  const { head, last } = splitLast(command);
  if (head) return head + addTrait(last, name);
  const v = command.trim();
  // After "willpower 2 3" a trait can only start a new roll.
  if (!v || isWillpowerLine(v)) return `(${name})`;
  const open = v.indexOf("(");
  if (open >= 0) {
    const before = v.slice(0, open);
    const close = v.indexOf(")", open);
    if (close >= 0) {
      const inner = v.slice(open + 1, close).trim().replace(/,\s*$/, "");
      const after = v.slice(close + 1);
      return inner ? `${before}(${inner}, ${name})${after}` : `${before}(${name})${after}`;
    }
    const inner = v.slice(open + 1).trim().replace(/,\s*$/, "");
    return inner ? `${before}(${inner}, ${name})` : `${before}(${name})`;
  }
  return `(${v}, ${name})`;
}

/** A difficulty written after a pool's ")": the word, then its number if there is one. */
const DIFFICULTY = /\b(?:difficulty|diff|vs|dc)(?![a-z])(?:\s*(\d+))?/i;

/** Where the digits of the difficulty being typed (after the last ";") sit in `command`; null when there are none. */
export function diffNumber(command: string): { start: number; end: number } | null {
  const from = command.lastIndexOf(";") + 1;
  const close = command.indexOf(")", from);
  if (close < 0) return null;
  const m = command.slice(close + 1).match(DIFFICULTY);
  if (!m || m[1] === undefined) return null;
  const end = close + 1 + m.index! + m[0].length;
  return { start: end - m[1].length, end };
}

/** Finishes a half-typed "d", "di" or "dif" among a roll's modifiers as "diff"; dropped when the roll has one already. */
function finishDiff(modifiers: string): string {
  const half = /(?:^|\s+)(?:d|di|dif)$/i;
  const parts = modifiers.split("+").map((p) => p.trim());
  if (!parts.some((p) => half.test(p))) return modifiers;
  let has = DIFFICULTY.test(modifiers);
  const done = parts.flatMap((p) => {
    if (!half.test(p)) return [p];
    const word = has ? "" : "diff";
    has = true;
    return [p.replace(half, ""), word];
  });
  return done.filter(Boolean).join(" + ");
}

/**
 * The command line after pressing Diff: "" → "() diff 1", "(dex) bs" → "(dex) bs + diff 1", "(dex) diff 3" → "(dex) diff 4".
 * A half-typed "diff" is finished: "(dex) di" → "(dex) diff 1". Works on the part after the last ";"; null when that part is not a parenthesised roll ("rouse").
 */
export function addDiff(command: string): string | null {
  const { head, last } = splitLast(command);
  const empty = last.match(/^\s*(\/?)\s*(?:di|dif|diff)?\s*$/i);
  const m = (empty ? `${empty[1]}()` : last).match(/^(\s*\/?\s*)\(([^()]*)\)?([^()]*)$/);
  if (!m) return null;
  const pool = `${head}${m[1].trim()}(${m[2].trim().replace(/\s*,$/, "")})`;
  const after = finishDiff(m[3].trim());
  const now = diffNumber(`()${after}`);
  if (now) {
    const at = { start: now.start - 2, end: now.end - 2 };
    return `${pool} ${after.slice(0, at.start)}${Number(after.slice(at.start, at.end)) + 1}${after.slice(at.end)}`;
  }
  if (DIFFICULTY.test(after)) return `${pool} ${after.replace(DIFFICULTY, "$& 1")}`;
  const others = after.replace(/\s*\+$/, "");
  return others ? `${pool} ${others} + diff 1` : `${pool} diff 1`;
}

/** The reminder a roll carries when the player wrote a Rouse check beside it (owner's rule: never rolled for them). */
export const rouseReminder = (n: number) => (n === 1 ? "Rouse check needed: type rouse" : `${n} Rouse checks needed: type rouse ${n}`);

/** The pool line's name for Blood Surge dice. */
export const surgePart = (n: number) => `Blood Surge ${n}`;

/** The three fixed one-tap pools in the command-line pop-up, in this order (owner, v1.08). */
export const QUICK_POOLS: readonly string[] = ["(dex, stealth)", "(int, investigation)", "(cha, persuasion)"];

const ROLL_MODIFIERS = ["specialty", "diff", "bloodsurge", "rouse"] as const;

/** A Tab completion. `select` (v1.12) is the difficulty's number, to be selected so that typing replaces it. */
export interface Completion {
  value: string;
  cursor: number;
  select?: { start: number; end: number };
}

/** Tab on a second "di" in a roll that has its difficulty: drops the word and selects the number there. Else null. */
function keepDifficulty(before: string, after: string): Completion | null {
  const close = before.indexOf(")") + 1;
  const mods = [before.slice(close).trim().replace(/\s*\+$/, ""), after.trim().replace(/^\+\s*/, "")];
  const value = `${before.slice(0, close)} ${mods.filter(Boolean).join(" + ")}`;
  const select = /^\s*\d/.test(after) ? null : diffNumber(value);
  return select && { value, cursor: select.end, select };
}

/** `before` ends in "diff": keeps the number that follows, or adds a 1, and selects it. */
function completeDiff(before: string, after: string): Completion {
  const digits = after.match(/^\s*(\d+)/);
  const start = before.length + (digits ? digits[0].length - digits[1].length : 1);
  const end = start + (digits ? digits[1].length : 1);
  return { value: digits ? before + after : `${before} 1${after}`, cursor: end, select: { start, end } };
}

function completeSegmentAt(seg: string, segCursor: number): Completion | null {
  const before = seg.slice(0, segCursor);
  const after = seg.slice(segCursor);
  if (/^[a-z0-9_-]/i.test(after)) return null;

  const opensBefore = before.split("(").length - 1;
  const closesBefore = before.split(")").length - 1;

  if (opensBefore === 1 && closesBefore === 0) {
    const openIdx = before.indexOf("(");
    const commaIdx = before.lastIndexOf(",");
    const slotStart = Math.max(openIdx, commaIdx) + 1;
    const rawSlot = before.slice(slotStart);
    const lead = rawSlot.match(/^\s*/)?.[0] ?? "";
    const token = rawSlot.slice(lead.length);
    const done = completePoolToken(token);
    if (!done) return null;
    const nextBefore = `${before.slice(0, slotStart)}${lead}${done}`;
    return { value: nextBefore + after, cursor: nextBefore.length };
  }

  if (opensBefore === 1 && closesBefore === 1 && before.indexOf("(") < before.indexOf(")")) {
    if (after.includes("(") || after.includes(")")) return null;
    const closeIdx = before.indexOf(")");
    const plusIdx = before.lastIndexOf("+");
    const modStart = (plusIdx > closeIdx ? plusIdx : closeIdx) + 1;
    const rawMod = before.slice(modStart);
    const lead = rawMod.match(/^\s*/)?.[0] ?? "";
    const token = rawMod.slice(lead.length);
    if (!token || !/^[a-z]+$/i.test(token)) return null;
    const w = token.toLowerCase();
    let hit: string | null = null;
    if (w === "bs") {
      hit = "bloodsurge";
    } else {
      const hits = ROLL_MODIFIERS.filter((m) => m.startsWith(w));
      if (hits.length === 1 && (hits[0] !== w || w === "diff")) hit = hits[0];
    }
    if (!hit) return null;
    const nextBefore = `${before.slice(0, modStart)}${lead}${hit}`;
    if (hit === "diff") return keepDifficulty(before.slice(0, modStart), after) ?? completeDiff(nextBefore, after);
    return { value: nextBefore + after, cursor: nextBefore.length };
  }

  if (!seg.includes("(") && !seg.includes(")") && !/\S/.test(after)) {
    const m = before.trim().match(/^\/?([a-z]+)$/i);
    if (!m) return null;
    const word = m[1].toLowerCase();
    // As the Diff chip does on an empty line. A lone "d" stays "damage".
    if (/^(?:di|dif|diff)$/.test(word)) return completeDiff("() diff", after);
    if (ALIASES[word] !== undefined) {
      const done = ALIASES[word];
      return { value: done + after, cursor: done.length };
    }
    const hits = COMMAND_NAMES.filter((n) => n.startsWith(word));
    if (hits.length === 1 && hits[0] !== word) {
      const done = hits[0];
      return { value: done + after, cursor: done.length };
    }
  }

  return null;
}

/**
 * Cursor-aware Tab completion:
 * - Inside `(...)`: completes attributes and skills via `completePoolToken` (never Disciplines).
 * - After `)`: completes `+`-separated roll modifiers (`specialty`, `diff` with its number, `bloodsurge`, `rouse`).
 * - Outside parentheses: completes single-word command `ALIASES` and `COMMAND_NAMES` (never traits).
 */
export function completeAt(
  input: string,
  sheet: Sheet,
  cursor: number = input.length,
): Completion | null {
  void sheet;
  const pos = Math.max(0, Math.min(input.length, cursor));
  const prevSemi = pos === 0 ? -1 : input.lastIndexOf(";", pos - 1);
  const nextSemi = input.indexOf(";", pos);
  const segEnd = nextSemi < 0 ? input.length : nextSemi;

  const rawSeg = input.slice(prevSemi + 1, segEnd);
  const leadLen = prevSemi >= 0 ? (rawSeg.match(/^\s*/)?.[0].length ?? 0) : 0;
  const seg = rawSeg.slice(leadLen);
  const segCursor = Math.max(0, pos - (prevSemi + 1 + leadLen));

  const done = completeSegmentAt(seg, segCursor);
  if (!done) return null;

  const head = prevSemi >= 0 ? `${input.slice(0, prevSemi).trimEnd()}; ` : "";
  const tail = input.slice(segEnd);
  return {
    value: head + done.value + tail,
    cursor: head.length + done.cursor,
    ...(done.select && { select: { start: head.length + done.select.start, end: head.length + done.select.end } }),
  };
}

/** Tab completion at the end of `input`, returning the completed command string or `null`. */
export function completeLast(input: string, sheet: Sheet): string | null {
  return completeAt(input, sheet, input.length)?.value ?? null;
}
