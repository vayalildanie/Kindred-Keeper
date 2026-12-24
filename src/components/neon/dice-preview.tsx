import { rouseReminder, type PoolPlan } from "@/lib/rules/command";

/**
 * The toast that shows the dice about to be rolled: normal dice, then Hunger dice with
 * a "!" badge. Hidden (and faded out) when `plan` is null. Not a live region: screen readers hear the receipt
 * when the roll runs, not every keystroke.
 */
/** "5 normal dice, 2 of them Blood Surge, and 2 Hunger dice": the same order and marks as the tiles. */
function previewName(plan: PoolPlan): string {
  const normal = `${plan.normal} normal dice${plan.surgeNormal > 0 ? `, ${plan.surgeNormal} of them Blood Surge,` : ""}`;
  const hunger = `${plan.hunger} Hunger dice${plan.surgeHunger > 0 ? `, ${plan.surgeHunger} of them Blood Surge` : ""}`;
  return `${normal} and ${hunger}`;
}

export function DicePreview({ plan, label }: { plan: PoolPlan | null; label: string }) {
  return (
    <div className={`pv${plan ? " on" : ""}`} data-testid="dice-preview">
      {plan && (
        <>
          <div className="pv-h">
            <span>{label}</span>
            <b>
              {plan.total} {plan.total === 1 ? "die" : "dice"}
              {plan.difficulty !== null ? ` · diff ${plan.difficulty}` : ""}
            </b>
          </div>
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
      )}
    </div>
  );
}
