import { rouseReminder, type PoolPlan } from "@/lib/rules/command";
import type { Roll } from "@/lib/rules/dice";
import { oddsText, type Odds } from "@/lib/rules/odds";
import type { WillpowerPlan } from "@/lib/rules/willpower";
import { PreviewClear } from "./preview-clear";

/** The line saying why Willpower can't run: the command line points screen readers to it. */
export const REFUSAL_ID = "kk-cmd-why";

export interface DicePreviewProps {
  /** The roll about to run, or the one that just ran. */
  plan: PoolPlan | null;
  /** A Willpower re-roll being typed (v1.12); shown instead of `plan`. */
  willpower: WillpowerPlan | null;
  /** Null hides them: no difficulty, or "Calculate the odds" is off. */
  odds: Odds | null;
  label: string;
  /** Empties the command line; gives the pop-up its ×. Left out when nothing is being typed. */
  onClear?: () => void;
}

/**
 * The toast that shows the dice about to be rolled: normal dice, then Hunger dice with a "!" badge. Hidden (and faded
 * out) when there is nothing to show. Not a live region: screen readers hear the receipt when the roll runs, not every
 * keystroke. Its dice are always numbers: they carry no `data-face`, so Dice Symbols leaves them alone.
 */
export function DicePreview({ plan, willpower, odds, label, onClear }: DicePreviewProps) {
  const shown = willpower !== null || plan !== null;
  return (
    <div className={`pv${shown ? " on" : ""}`} data-testid="dice-preview">
      {willpower ? <WillpowerDice plan={willpower} label={label} /> : plan && <PoolDice plan={plan} label={label} />}
      {odds && <OddsRows odds={odds} />}
      {/* With normal dice in the pool, a Hunger die count under 5 means Hunger itself is under 5. */}
      {odds && !willpower && plan?.inlineSurge && plan.normal > 0 && plan.hunger < 5 && (
        <p className="safe">Counts the 5 in 10 chance that Hunger rises first.</p>
      )}
      {shown && onClear && <PreviewClear onClear={onClear} />}
    </div>
  );
}

function Heading({ label, dice, difficulty }: { label: string; dice: number; difficulty: number | null }) {
  return (
    <div className="pv-h">
      <span>{label}</span>{" "}
      <b>
        {dice} {dice === 1 ? "die" : "dice"}
        {difficulty !== null ? ` · diff ${difficulty}` : ""}
      </b>
    </div>
  );
}

/** "5 normal dice, 2 of them Blood Surge, and 2 Hunger dice": the same order and marks as the tiles. */
function previewName(plan: PoolPlan): string {
  const normal = `${plan.normal} normal dice${plan.surgeNormal > 0 ? `, ${plan.surgeNormal} of them Blood Surge,` : ""}`;
  const hunger = `${plan.hunger} Hunger dice${plan.surgeHunger > 0 ? `, ${plan.surgeHunger} of them Blood Surge` : ""}`;
  return `${normal} and ${hunger}`;
}

function PoolDice({ plan, label }: { plan: PoolPlan; label: string }) {
  return (
    <>
      <Heading label={label} dice={plan.total} difficulty={plan.difficulty} />
      {plan.total === 0 ? (
        <p className="safe">Tap a skill or attribute to add it to the roll.</p>
      ) : (
        <>
          <div className="tiles" role="img" aria-label={previewName(plan)}>
            {Array.from({ length: plan.normal }, (_, i) => (
              <span key={`n${i}`} className={i >= plan.normal - plan.surgeNormal ? "t s" : "t"} data-testid="die-normal">
                ?<small>{i + 1}</small>
              </span>
            ))}
            {Array.from({ length: plan.hunger }, (_, i) => (
              <span key={`h${i}`} className={i >= plan.hunger - plan.surgeHunger ? "t h s" : "t h"} data-testid="die-hunger">
                ?
              </span>
            ))}
          </div>
          <p className="safe">{plan.parts.join(" + ")}</p>
          {plan.surge > 0 && (
            <p className={plan.inlineSurge ? undefined : "safe"}>
              Blood Surge +{plan.surge}
              {plan.inlineSurge ? " (rolls 1 Rouse check first — Hunger may rise by 1)" : ""}
            </p>
          )}
          {plan.rouse > 0 && <p>{rouseReminder(plan.rouse)}</p>}
          {plan.hunger > 0 ? (
            <p>
              {plan.hunger} Hunger {plan.hunger === 1 ? "die" : "dice"} (!): a 10 can make a critical messy, a 1 can make a failure
              bestial.
            </p>
          ) : (
            <p className="safe">No Hunger dice: this roll can&apos;t be messy or bestial.</p>
          )}
        </>
      )}
    </>
  );
}

/** A die that already lies on the table; `n` is its number on the receipt (null for a Hunger die). */
interface LyingDie {
  n: number | null;
  value: number;
  hunger: boolean;
  surge?: true;
}

function numbered(roll: Roll): LyingDie[] {
  let n = 0;
  return roll.dice.map((d) => ({ ...d, n: d.hunger ? null : ++n }));
}

/** "Keeping normal die 1 (8) and Hunger dice 6, 1. Rerolling 2 (4) and 3 (2)." */
function rerollName(keep: LyingDie[], reroll: LyingDie[]): string {
  const die = (d: LyingDie) => `${d.n} (${d.value})`;
  const normal = keep.filter((d) => !d.hunger);
  const hunger = keep.filter((d) => d.hunger);
  const kept = [
    normal.length > 0 && `normal ${normal.length === 1 ? "die" : "dice"} ${normal.map(die).join(", ")}`,
    hunger.length > 0 && `Hunger ${hunger.length === 1 ? "die" : "dice"} ${hunger.map((d) => d.value).join(", ")}`,
  ].filter(Boolean);
  const last = reroll.length - 1;
  const again = `${reroll.slice(0, last).map(die).join(", ")}${last > 0 ? " and " : ""}${die(reroll[last])}`;
  return `${kept.length > 0 ? `Keeping ${kept.join(" and ")}. ` : ""}Rerolling ${again}.`;
}

function WillpowerDice({ plan, label }: { plan: WillpowerPlan; label: string }) {
  if (!plan.ok) {
    return (
      <>
        <div className="pv-h">
          <span>{label}</span> <b>Willpower</b>
        </div>
        <p className="pv-no" id={REFUSAL_ID}>
          {plan.reason}
        </p>
      </>
    );
  }
  const dice = numbered(plan.roll);
  const again = (d: LyingDie) => d.n !== null && plan.picks.includes(d.n);
  const keep = dice.filter((d) => !again(d));
  const reroll = dice.filter(again);
  const tile = (d: LyingDie, i: number, look: string) => (
    <span key={i} className={`t${d.hunger ? " h" : ""}${d.surge ? " s" : ""} ${look}`}>
      {d.value}
      {d.n !== null && <small>{d.n}</small>}
    </span>
  );
  return (
    <>
      <Heading label={label} dice={reroll.length} difficulty={plan.roll.difficulty || null} />
      <div className="wprow" role="img" aria-label={rerollName(keep, reroll)}>
        {keep.length > 0 && (
          <>
            <span className="wl">Keeping</span>
            <div className="tiles">{keep.map((d, i) => tile(d, i, d.value >= 6 ? "keep ok" : "keep lo"))}</div>
          </>
        )}
        <span className="wl">Rerolling</span>
        <div className="tiles">{reroll.map((d, i) => tile(d, i, "rr"))}</div>
      </div>
      <p>Spends 1 Willpower. Add or change the numbers to pick other normal dice, up to 3.</p>
    </>
  );
}

/** Success and failure out of 100, each with the special results inside it. */
function OddsRows({ odds }: { odds: Odds }) {
  const text = oddsText(odds);
  const part = (name: string, value: string | null) =>
    value !== null && (
      <span>
        {name} <b>{value}</b>{" "}
      </span>
    );
  return (
    <div className="odds">
      <span className="ol">Success</span> <b className="ov">{text.success}</b>{" "}
      <span className="od">
        {part("critical", text.critical)}
        {part("messy critical", text.messy)}
      </span>{" "}
      <span className="ol">Failure</span> <b className="ov">{text.failure}</b>{" "}
      <span className="od">{part("bestial", text.bestial)}</span>
    </div>
  );
}
