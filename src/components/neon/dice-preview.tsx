import type { PoolPlan } from "@/lib/rules/command";

/**
 * The toast that shows the dice about to be rolled: normal dice, then Hunger dice with
 * a "!" badge. Hidden (and faded out) when `plan` is null.
 */
export function DicePreview({ plan, label }: { plan: PoolPlan | null; label: string }) {
  return (
    <div className={`pv${plan ? " on" : ""}`} data-testid="dice-preview" role="status" aria-live="polite">
      {plan && (
        <>
          <div className="pv-h">
            <span>{label}</span>
            <b>
              {plan.total} {plan.total === 1 ? "die" : "dice"}
              {plan.difficulty !== null ? ` · diff ${plan.difficulty}` : ""}
            </b>
          </div>
          <div className="tiles" role="img" aria-label={`${plan.normal} normal dice and ${plan.hunger} Hunger dice`}>
            {Array.from({ length: plan.normal }, (_, i) => (
              <span key={`n${i}`} className="t" data-testid="die-normal">
                ?
              </span>
            ))}
            {Array.from({ length: plan.hunger }, (_, i) => (
              <span key={`h${i}`} className="t h" data-testid="die-hunger">
                ?
              </span>
            ))}
          </div>
          <p className="safe">{plan.parts.join(" + ")}</p>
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
    </div>
  );
}
