/**
 * Runs a parsed command against the active character. Returns a log entry (a receipt)
 * and, when a tracked value changes, the new YAML text written by the part 1 editor.
 */
import { setTrack, setTracked } from "@/lib/sheet/edit";
import type { Sheet, Track } from "@/lib/sheet/types";
import { mendAmount, surgeDice } from "./blood-surge";
import { HELP_LINES, rouseReminder, surgePart, type Command } from "./command";
import { autoPicks, newRoll, normalIndexes, rerollNormal, rollD10, summarizeRoll, type Rng, type Roll } from "./dice";

export interface LogEntry {
  id: number;
  input: string;
  kind: "roll" | "rouse" | "set" | "help" | "error";
  /** One-line summary. */
  text: string;
  roll?: Roll;
  summary?: ReturnType<typeof summarizeRoll>;
  parts?: string[];
  rouse?: { dice: number[]; hungerBefore: number; hungerAfter: number };
  /** Dice a Blood Surge leaves waiting for the next roll. */
  surge?: number;
  lines?: readonly string[];
  /** A Willpower re-roll: the receipt number of the roll it re-rolled (set by the roll log). */
  rerollOf?: number;
}

export interface RunResult {
  entry: Omit<LogEntry, "id">;
  /** New YAML text when a tracked value changed. */
  text?: string;
  clearLog?: boolean;
}

export interface RunContext {
  text: string;
  sheet: Sheet;
  lastRoll: Roll | null;
  rng?: Rng;
  /** Blood Surge dice waiting for this character's next roll (0 or absent: none). */
  surge?: number;
}

type Counts = { superficial: number; aggravated: number };

/** Superficial fills empty boxes first; each point past that turns a superficial box aggravated. */
export function applyDamage(t: Track, type: "superficial" | "aggravated", amount: number): Counts {
  let { superficial, aggravated } = t;
  if (type === "aggravated") {
    aggravated = Math.min(t.max, aggravated + amount);
    superficial = Math.min(superficial, t.max - aggravated);
    return { superficial, aggravated };
  }
  const fill = Math.min(t.max - superficial - aggravated, amount);
  superficial += fill;
  const convert = Math.min(amount - fill, superficial);
  return { superficial: superficial - convert, aggravated: Math.min(t.max, aggravated + convert) };
}

export function applyHeal(t: Track, type: "superficial" | "aggravated", amount: number): Counts {
  return type === "aggravated"
    ? { superficial: t.superficial, aggravated: Math.max(0, t.aggravated - amount) }
    : { superficial: Math.max(0, t.superficial - amount), aggravated: t.aggravated };
}

const set = (input: string, summary: string, newText: string): RunResult => ({
  entry: { input, kind: "set", text: summary },
  text: newText,
});

const trackLabel = (track: "health" | "willpower") => (track === "health" ? "Health" : "Willpower");

function rollEntry(input: string, roll: Roll, parts: string[]): RunResult["entry"] {
  const summary = summarizeRoll(roll);
  const label = summary.label || (summary.successes > 0 ? "Success" : "No successes");
  const vs = roll.difficulty > 0 ? ` vs ${roll.difficulty}` : "";
  return {
    input,
    kind: "roll",
    roll,
    summary,
    parts,
    text: `${roll.rerolled ? "Willpower re-roll. " : ""}${label}: ${summary.successes} success${summary.successes === 1 ? "" : "es"}${vs}`,
  };
}

/** The dice a Willpower re-roll takes: the player's picks, checked, or the automatic choice. A string is a refusal. */
function willpowerPicks(roll: Roll, picks: number[] | null): number[] | string {
  if (normalIndexes(roll).length === 0) return "That roll has no normal dice to re-roll";
  if (picks === null) {
    const auto = autoPicks(roll);
    return auto.length ? auto : "No failed normal dice. Pick dice by number, e.g. willpower 1 2";
  }
  const normal = normalIndexes(roll).length;
  for (const [i, n] of picks.entries()) {
    if (!Number.isInteger(n) || n < 1 || n > normal) return `There is no normal die ${n}`;
    if (picks.indexOf(n) !== i) return `Die ${n} is picked twice`;
  }
  return picks;
}

/** One Rouse die: 1-5 raises Hunger by 1; at Hunger 5 it can't rise, and the receipt warns of frenzy instead. */
function rouseDie(hunger: number, rng: Rng): { die: number; hunger: number; frenzy: boolean } {
  const die = rng();
  if (die > 5) return { die, hunger, frenzy: false };
  return hunger < 5 ? { die, hunger: hunger + 1, frenzy: false } : { die, hunger, frenzy: true };
}

/** How a run of Rouse dice ended: "Hunger 5: frenzy risk", "Hunger rises to 3" or "Hunger holds at 2". */
const rouseOutcome = (before: number, after: number, frenzy: boolean) =>
  frenzy ? "Hunger 5: frenzy risk" : after > before ? `Hunger rises to ${after}` : `Hunger holds at ${after}`;

export function runCommand(cmd: Command, input: string, ctx: RunContext): RunResult {
  const { text, sheet } = ctx;
  const rng = ctx.rng ?? rollD10;
  const t = sheet.tracking;
  const error = (message: string): RunResult => ({ entry: { input, kind: "error", text: message } });

  switch (cmd.kind) {
    case "error":
      return error(cmd.message);
    case "help":
      return { entry: { input, kind: "help", text: "Commands", lines: HELP_LINES } };
    case "clear":
      return { entry: { input, kind: "set", text: "Receipts cleared" }, clearLog: true };
    case "roll": {
      const parts = cmd.parts.map((p) => p.label);
      if (cmd.bloodSurge) {
        if ((ctx.surge ?? 0) > 0) return error("Blood Surge is already waiting — roll without bs to use it");
        const bs = rouseDie(t.hunger, rng);
        const surge = surgeDice(sheet.bloodPotency);
        const roll = newRoll(cmd.pool + surge, bs.hunger, cmd.difficulty ?? 0, rng, surge);
        const base = rollEntry(input, roll, [...parts, surgePart(surge)]);
        const rollText = cmd.rouse ? `${base.text}. ${rouseReminder(cmd.rouse)}` : base.text;
        return {
          entry: {
            ...base,
            rouse: { dice: [bs.die], hungerBefore: t.hunger, hungerAfter: bs.hunger },
            text: `Blood Surge Rouse: rolled ${bs.die} (${rouseOutcome(t.hunger, bs.hunger, bs.frenzy)}). ${rollText}`,
          },
          text: bs.hunger !== t.hunger ? setTracked(text, "hunger", bs.hunger) : undefined,
        };
      }
      const surge = ctx.surge ?? 0;
      const roll = newRoll(cmd.pool + surge, t.hunger, cmd.difficulty ?? 0, rng, surge);
      const entry = rollEntry(input, roll, surge > 0 ? [...parts, surgePart(surge)] : parts);
      return { entry: cmd.rouse ? { ...entry, text: `${entry.text}. ${rouseReminder(cmd.rouse)}` } : entry };
    }
    case "bloodsurge": {
      if ((ctx.surge ?? 0) > 0) return error("Blood Surge is already waiting");
      const { die: d, hunger, frenzy } = rouseDie(t.hunger, rng);
      const outcome = rouseOutcome(t.hunger, hunger, frenzy);
      const surge = surgeDice(sheet.bloodPotency);
      return {
        entry: {
          input,
          kind: "rouse",
          text: `Blood Surge: rolled ${d}. ${outcome}. +${surge} dice on your next roll`,
          rouse: { dice: [d], hungerBefore: t.hunger, hungerAfter: hunger },
          surge,
        },
        text: hunger !== t.hunger ? setTracked(text, "hunger", hunger) : undefined,
      };
    }
    case "undo":
    case "redo":
    case "reroll":
      // All three need the receipt list, so the roll log (use-roll-log.ts) handles them.
      return error(`"${cmd.kind}" works from the command line`);
    case "willpower": {
      const last = ctx.lastRoll;
      if (last === null) return error("Nothing to re-roll yet");
      if (last.rerolled) return error("That roll already used its Willpower re-roll");
      const wp = t.willpower;
      if (wp.superficial + wp.aggravated >= wp.max) return error("Impaired: no undamaged Willpower to spend");
      const picks = willpowerPicks(last, cmd.picks);
      if (typeof picks === "string") return error(picks);
      const roll = rerollNormal(last, picks, rng);
      return { entry: rollEntry(input, roll, ["Willpower re-roll"]), text: setTrack(text, "willpower", applyDamage(wp, "superficial", 1)) };
    }
    case "rouse": {
      const dice: number[] = [];
      let hunger = t.hunger;
      let frenzy = false;
      for (let i = 0; i < cmd.count; i++) {
        const r = rouseDie(hunger, rng);
        dice.push(r.die);
        hunger = r.hunger;
        frenzy ||= r.frenzy;
      }
      const outcome = rouseOutcome(t.hunger, hunger, frenzy);
      return {
        entry: { input, kind: "rouse", text: `Rouse check: rolled ${dice.join(", ")}. ${outcome}`, rouse: { dice, hungerBefore: t.hunger, hungerAfter: hunger } },
        text: hunger !== t.hunger ? setTracked(text, "hunger", hunger) : undefined,
      };
    }
    case "hunger": {
      const h = Math.min(5, Math.max(0, cmd.set ?? t.hunger + (cmd.delta ?? 0)));
      return set(input, `Hunger ${h}`, setTracked(text, "hunger", h));
    }
    case "feed": {
      const h = Math.max(0, t.hunger - cmd.amount);
      return set(input, `Fed. Hunger ${h}`, setTracked(text, "hunger", h));
    }
    case "mend": {
      const health = t.health;
      if (cmd.agg) {
        if (health.aggravated === 0) return error("No aggravated Health damage to mend");
        const dice: number[] = [];
        let hunger = t.hunger;
        let frenzy = false;
        for (let i = 0; i < 3; i++) {
          const r = rouseDie(hunger, rng);
          dice.push(r.die);
          hunger = r.hunger;
          frenzy ||= r.frenzy;
        }
        const aggravated = health.aggravated - 1;
        let next = setTrack(text, "health", { superficial: health.superficial, aggravated });
        if (hunger !== t.hunger) next = setTracked(next, "hunger", hunger);
        return {
          entry: {
            input,
            kind: "rouse",
            text: `Mend aggravated: rolled ${dice.join(", ")}. ${rouseOutcome(t.hunger, hunger, frenzy)}. Health: ${aggravated} aggravated left (healed 1)`,
            rouse: { dice, hungerBefore: t.hunger, hungerAfter: hunger },
          },
          text: next,
        };
      }
      if (health.superficial === 0) return error("No superficial Health damage to mend");
      const per = mendAmount(sheet.bloodPotency);
      const dice: number[] = [];
      let hunger = t.hunger;
      let frenzy = false;
      let superficial = health.superficial;
      for (let i = 0; i < cmd.count && superficial > 0; i++) {
        const r = rouseDie(hunger, rng);
        dice.push(r.die);
        hunger = r.hunger;
        frenzy ||= r.frenzy;
        superficial = Math.max(0, superficial - per);
      }
      const healed = health.superficial - superficial;
      let next = setTrack(text, "health", { superficial, aggravated: health.aggravated });
      if (hunger !== t.hunger) next = setTracked(next, "hunger", hunger);
      return {
        entry: {
          input,
          kind: "rouse",
          text: `Mend: rolled ${dice.join(", ")}. ${rouseOutcome(t.hunger, hunger, frenzy)}. Health: ${superficial} superficial left (healed ${healed})`,
          rouse: { dice, hungerBefore: t.hunger, hungerAfter: hunger },
        },
        text: next,
      };
    }
    case "rest": {
      const wp = t.willpower;
      if (cmd.agg) {
        if (wp.aggravated === 0) return error("No aggravated Willpower damage to recover");
        const left = wp.aggravated - 1;
        return set(input, `Rest: 1 aggravated Willpower recovers. ${left} aggravated left`, setTrack(text, "willpower", { superficial: wp.superficial, aggravated: left }));
      }
      if (wp.superficial === 0) return error("No superficial Willpower damage to recover");
      const { composure, resolve } = sheet.attributes;
      const best = resolve > composure ? `Resolve ${resolve}` : `Composure ${composure}`;
      const want = cmd.amount ?? Math.max(composure, resolve);
      const recovered = Math.min(wp.superficial, want);
      const left = wp.superficial - recovered;
      return set(
        input,
        `Rest: Willpower recovers ${recovered} (${cmd.amount === null ? best : "your number"}). ${left} superficial left`,
        setTrack(text, "willpower", { superficial: left, aggravated: wp.aggravated }),
      );
    }
    case "damage":
    case "heal": {
      const track = t[cmd.track];
      const counts = cmd.kind === "damage" ? applyDamage(track, cmd.type, cmd.amount) : applyHeal(track, cmd.type, cmd.amount);
      return set(
        input,
        `${trackLabel(cmd.track)}: ${counts.superficial} superficial, ${counts.aggravated} aggravated of ${track.max}`,
        setTrack(text, cmd.track, counts),
      );
    }
    case "remorse": {
      const { rating, stains } = t.humanity;
      if (stains === 0) return error("No stains: no Remorse check needed");
      const empty = Math.max(0, 10 - rating - stains);
      const roll = newRoll(Math.max(1, empty), 0, 0, rng);
      const passed = summarizeRoll(roll).successes > 0;
      const after = passed ? rating : Math.max(0, rating - 1);
      let next = setTracked(text, "humanity.stains", 0);
      if (after !== rating) next = setTracked(next, "humanity.rating", after);
      const entry = rollEntry(input, roll, [`Remorse: ${empty} empty Humanity box${empty === 1 ? "" : "es"}`]);
      return {
        entry: {
          ...entry,
          text: passed ? `Remorse: success. Stains cleared; Humanity stays ${rating}` : `Remorse: failed. Humanity drops to ${after}; stains cleared`,
        },
        text: next,
      };
    }
    case "stain": {
      const s = Math.min(10 - t.humanity.rating, Math.max(0, t.humanity.stains + cmd.delta));
      return set(input, `Stains ${s}`, setTracked(text, "humanity.stains", s));
    }
    case "humanity": {
      const r = Math.min(10, Math.max(0, cmd.set));
      let next = setTracked(text, "humanity.rating", r);
      if (t.humanity.stains > 10 - r) next = setTracked(next, "humanity.stains", 10 - r);
      return set(input, `Humanity ${r}`, next);
    }
    case "xp": {
      const earned = t.experience.earned + cmd.delta;
      return set(input, `Experience earned ${earned}`, setTracked(text, "experience.earned", earned));
    }
  }
}
