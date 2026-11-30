/**
 * Runs a parsed command against the active character. Returns a log entry (a receipt)
 * and, when a tracked value changes, the new YAML text written by the part 1 editor.
 */
import { setTrack, setTracked } from "@/lib/sheet/edit";
import type { Sheet, Track } from "@/lib/sheet/types";
import { HELP_LINES, type Command } from "./command";
import { newRoll, rollD10, summarizeRoll, type Rng, type Roll } from "./dice";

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
  lines?: readonly string[];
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
    text: `${roll.rerolled ? "Re-roll. " : ""}${label}: ${summary.successes} success${summary.successes === 1 ? "" : "es"}${vs}`,
  };
}

/** Re-rolls up to three failed normal dice (the player's best choice), once per roll. */
function rerollFailed(roll: Roll, rng: Rng): Roll | null {
  const dice = roll.dice.map((d) => ({ ...d }));
  const failed = dice.filter((d) => !d.hunger && d.value < 6).slice(0, 3);
  if (failed.length === 0) return null;
  for (const d of failed) d.value = rng();
  return { dice, difficulty: roll.difficulty, rerolled: true };
}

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
      const roll = newRoll(cmd.pool, Math.min(t.hunger, cmd.pool), cmd.difficulty ?? 0, rng);
      return { entry: rollEntry(input, roll, cmd.parts.map((p) => p.label)) };
    }
    case "undo":
    case "reroll":
      // Both need the receipt list, so the roll log (use-roll-log.ts) handles them.
      return error(`"${cmd.kind}" works from the command line`);
    case "wpReroll": {
      if (ctx.lastRoll === null) return error("Nothing to re-roll yet");
      if (ctx.lastRoll.rerolled) return error("That roll was already re-rolled");
      const roll = rerollFailed(ctx.lastRoll, rng);
      if (roll === null) return error("No failed normal dice to re-roll");
      const parts = ["Willpower re-roll"];
      return { entry: rollEntry(input, roll, parts), text: setTrack(text, "willpower", applyDamage(t.willpower, "superficial", 1)) };
    }
    case "rouse": {
      const dice: number[] = [];
      let hunger = t.hunger;
      let frenzy = false;
      for (let i = 0; i < cmd.count; i++) {
        const d = rng();
        dice.push(d);
        if (d <= 5) {
          if (hunger < 5) hunger++;
          else frenzy = true;
        }
      }
      const outcome = frenzy ? "Hunger 5: frenzy risk" : hunger > t.hunger ? `Hunger rises to ${hunger}` : `Hunger holds at ${hunger}`;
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
