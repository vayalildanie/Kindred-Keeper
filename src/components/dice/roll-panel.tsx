"use client";

import { useState } from "react";
import { newRoll, rerollWillpower, summarizeRoll, type Roll, type Rng } from "@/lib/rules/dice";
import { cn } from "@/lib/utils";
import { DiceTray } from "./dice-tray";

export interface RollPanelProps {
  initialPool: number;
  hunger: number;
  traits?: string[];
  rng?: Rng;
  onRolled?(roll: Roll): void;
}

const MIN_POOL = 1;
const MAX_POOL = 15;
const MAX_DIFFICULTY = 10;

const stepButton =
  "flex size-11 items-center justify-center rounded-lg border bg-raised text-xl outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-clan disabled:cursor-not-allowed disabled:opacity-40 md:size-8";
const actionButton =
  "min-h-11 flex-1 rounded-lg border px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-clan disabled:cursor-not-allowed disabled:opacity-40 md:min-h-8";

function clampInt(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.floor(Number.isFinite(n) ? n : min)));
}

export function RollPanel({ initialPool, hunger, traits, rng, onRolled }: RollPanelProps) {
  const [pool, setPool] = useState(() => clampInt(initialPool, MIN_POOL, MAX_POOL));
  const [difficulty, setDifficulty] = useState(0);
  const [roll, setRoll] = useState<Roll | null>(null);

  const summary = roll ? summarizeRoll(roll) : null;
  const shownHunger = Math.min(Math.max(0, Math.floor(hunger)), pool);

  function doRoll() {
    const next = newRoll(pool, hunger, difficulty, rng);
    setRoll(next);
    onRolled?.(next);
  }

  function doReroll() {
    if (!roll) return;
    const next = rerollWillpower(roll, rng).roll;
    setRoll(next);
    onRolled?.(next);
  }

  return (
    <div className="space-y-4">
      {traits && traits.length > 0 && (
        <p className="text-sm text-muted-text">{traits.join(" + ")}</p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">Pool</span>
        <div className="flex items-center gap-3">
          <button type="button" className={stepButton} aria-label="Fewer dice" disabled={pool <= MIN_POOL} onClick={() => setPool(pool - 1)}>
            −
          </button>
          <span className="min-w-8 text-center text-lg tabular-nums">{pool}</span>
          <button type="button" className={stepButton} aria-label="More dice" disabled={pool >= MAX_POOL} onClick={() => setPool(pool + 1)}>
            +
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">Hunger</span>
        <span className="text-lg tabular-nums text-clan">{shownHunger}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">Difficulty</span>
        <div className="flex items-center gap-3">
          <button type="button" className={stepButton} aria-label="Lower difficulty" disabled={difficulty <= 0} onClick={() => setDifficulty(difficulty - 1)}>
            −
          </button>
          <span className="min-w-8 text-center text-lg tabular-nums">{difficulty}</span>
          <button type="button" className={stepButton} aria-label="Raise difficulty" disabled={difficulty >= MAX_DIFFICULTY} onClick={() => setDifficulty(difficulty + 1)}>
            +
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={cn(actionButton, "border-clan bg-clan text-white")} onClick={doRoll}>
          Roll {pool} dice
        </button>
        <button
          type="button"
          className={cn(actionButton, "bg-raised hover:bg-muted")}
          aria-label="Reroll · 1 Willpower"
          disabled={!summary?.canReroll}
          onClick={doReroll}
        >
          <span aria-hidden="true" className="whitespace-nowrap sm:hidden">
            Reroll (1 WP)
          </span>
          <span aria-hidden="true" className="hidden whitespace-nowrap sm:inline">
            Reroll · 1 Willpower
          </span>
        </button>
      </div>
      <DiceTray roll={roll} />
      <div role="status" className="flex items-center gap-3">
        {summary && (
          <>
            <span className="font-display text-5xl leading-none tabular-nums">{summary.successes}</span>
            {summary.label && (
              <span className="rounded-full border border-clan px-3 py-1 text-sm text-clan">{summary.label}</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
