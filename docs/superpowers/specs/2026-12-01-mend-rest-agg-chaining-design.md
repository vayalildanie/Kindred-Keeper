# mend agg, rest agg and chained commands (design, approved 2026-12-01)

## Why

Aggravated damage could not be recovered from the command line (`mend agg` was refused on purpose, `rest` heals
superficial Willpower only), and players want to type several commands at once, as in a terminal.

## Decided

- **`mend agg`** (no argument): 3 Rouse checks, heals 1 aggravated Health. Failed checks raise Hunger as `mend` does;
  at Hunger 5 it warns of frenzy and still heals. With no aggravated Health damage it rolls nothing and says so.
  Rerollable and undoable like `mend`. A number (`mend agg 2`, `mend 2 agg`) is refused: "mend agg takes no number;
  run it again to mend more".
- **`rest agg`** (no argument): recovers 1 aggravated Willpower, no dice. With none it says so. A number is refused
  the same way ("rest agg takes no number; run it again to recover more").
- **`;` chains commands**, like a terminal: `3; rouse; dmg 1` runs left to right, each part with its own receipt and
  its own undo step; the last receipt takes focus. A failing part gets an error receipt and the rest still run. Each
  part starts from the text the part before it left, so `dmg 1; dmg 1` counts 2. `undo` / `reroll` inside a line act
  on the part before them. History keeps the whole line once. Empty parts (`3;;4`, trailing `;`) are skipped.
- **Preview and Tab** act on the part being typed (after the last `;`).

## Approaches

1. Chain in the roll log (`use-roll-log.ts`): split, then run each part through the same path, threading the text.
   **Picked**: undo steps, receipts and surges already live there.
2. A `chain` command kind in `parseCommand` that `runCommand` folds: rejected, `undo`/`reroll`/`clear` and the undo
   stack are roll-log concerns the pure layer cannot see.

## Non-goals

No `&&` (stop on error) form; no quoting of `;`.
