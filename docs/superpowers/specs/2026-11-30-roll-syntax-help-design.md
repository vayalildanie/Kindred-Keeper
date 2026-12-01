# Roll syntax and help menu (part of Kindred-Keeper version 1.02)

Status: approved by the owner and built (2026-11-30), in 1.02.

## Why

The `r` roll prefix was unclear. The owner wants a roll's pool to be visibly marked with parentheses when the player
adds anything around it (a difficulty, a Rouse reminder), while a bare pool such as `dex` or `dex + stealth` keeps
working with no fuss. The help menu should list every command with its limits.

## Roll syntax

- **A bare pool rolls as today:** `dex`, `dex + stealth`, `6`, `brawl + resolve`. Chips keep working.
- **Parentheses mark the pool:** `(dex + stealth)`, `(dex)`, `(brawl + resolve)`. Only traits, numbers, `+` and `-`
  go inside.
- **Difficulty sits outside, before or after:** `(brawl + resolve) diff 2` and `diff 2 (cha + persuasion)` are the
  same roll. `vs`, `dc` and `difficulty` work as `diff` does today. A bare pool keeps its trailing difficulty
  (`dex + stealth diff 3`), so nothing typed today breaks.
- **Rouse reminder (owner's choice: a reminder, never rolled):** `rouse` (or `rouse 2`) written outside the
  parentheses, before or after, marks that the roll needs a Rouse check. The roll happens; nothing is rolled for the
  Rouse; the receipt adds "Rouse check needed: type rouse" (or "2 Rouse checks needed: type rouse 2"), and the dice
  preview shows the same line before rolling. `rouse` on its own is still the Rouse command.
- Words outside the parentheses must be a difficulty or a Rouse reminder; anything else is refused with a short
  message naming the word. Unbalanced parentheses are refused ("Close the parentheses").
- **The `r` roll prefix is removed**, with no special message: `r dex + stealth` or `r 6` is handled like any
  other input the command line doesn't understand. The `r` alias for `rouse` (Tab and Enter on `r` alone) is kept.
- **Tab** completes the last trait inside or outside parentheses: `(dex + stea` → `(dex + stealth`.
- A waiting Blood Surge applies to any of these rolls, as now.

## Help menu

Add, in the existing style: `help · ?`, `feed · feed 2` (Hunger down), the roll forms
(`(dex + stealth) diff 2`, `diff 2 (cha + persuasion)`, `(dex + stealth) rouse` for the reminder), `mend` up to 3
(`mend · mend 3`), and `rest 2` meaning "recover exactly 2". Remove nothing else; drop any mention of the `r` prefix.

## Tests (one per rule, where it lives)

command: bare pool, parenthesised pool, single trait both ways, diff before and after, `vs`/`dc`, rouse reminder
before and after with a count, unknown outside word refused, unbalanced refused, `r dex` and `r 6` refused like other
unknown input, `r` alone still rouse, Tab inside parentheses, `planPool` with parentheses and surge, help lines present. run-command:
the reminder text on the receipt with no Hunger change. shell: preview shows the reminder line; a parenthesised
roll with a waiting surge uses it.
