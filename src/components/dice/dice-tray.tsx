import { cn } from "@/lib/utils";
import type { Roll } from "@/lib/rules/dice";

export interface DiceTrayProps {
  roll: Roll | null;
}

export function DiceTray({ roll }: DiceTrayProps) {
  if (!roll || roll.dice.length === 0) return null;
  return (
    <div className="grid grid-cols-5 gap-2">
      {roll.dice.map((die, i) => {
        const hit = die.value >= 6;
        return (
          <div
            key={i}
            data-die={die.hunger ? "hunger" : "regular"}
            role="img"
            aria-label={die.hunger ? `${die.value}, Hunger` : String(die.value)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl border text-xl font-semibold tabular-nums",
              die.hunger
                ? hit
                  ? "border-clan bg-clan text-clan-fg"
                  : "border-clan bg-transparent text-clan-text"
                : hit
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-raised text-muted-foreground",
            )}
          >
            {die.value === 10 ? "✦" : die.value}
          </div>
        );
      })}
    </div>
  );
}
