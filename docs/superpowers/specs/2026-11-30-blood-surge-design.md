# Blood Surge (part of Kindred-Keeper version 1.02)

Status: approved by the owner and built (2026-11-30), in 1.02.

## Why

Players Blood Surge before a roll. The owner wants it as its own command, like a Rouse check, whose bonus dice show
in the next roll's preview, and the rolling system to stay water-tight through `undo`, `reroll` and `willpower`.

## The command

`bloodsurge` (also `blood surge`; alias `bs`, Tab writes it out). Allowed while locked (a play action).

1. **Rouse die:** rolls one die exactly like `rouse`: 1–5 raises Hunger by 1; at Hunger 5 it says
   "Hunger 5: frenzy risk" and Hunger stays 5.
2. **Bonus:** the surge waits for the next **dice-pool roll** and adds dice by Blood Potency, read from the existing
   table (`src/lib/sheet/data/rules.json`, `surge`): BP 0 → +1, 1–2 → +2, 3–4 → +3, 5–6 → +4, 7–8 → +5, 9–10 → +6.
   The bonus applies even if the Rouse die raised Hunger or warned of frenzy.
3. **Receipt:** "Blood Surge: rolled 4. Hunger rises to 3. +2 dice on your next roll" (or "Hunger holds at 2").
4. **Refused**, nothing rolled: a surge is already waiting for this character → "Blood Surge is already waiting".

## What uses it up

- Only a dice-pool roll (typed, `r …`, or a pool chip). It uses the whole bonus once, then nothing waits.
- Rouse checks, `hunger`, `feed`, damage, healing, stains, Humanity, `xp`, `help`, `clear`, `willpower` and errors
  leave it waiting.
- A waiting surge belongs to the character who rolled it: switching character neither carries it over nor loses it.
- It lives in memory for the visit, like the undo history (a reload clears it).

## Dice

- Pool = typed pool + surge dice. Hunger dice = min(Hunger, pool), as always.
- Surge dice are marked. The marks go on normal dice first; only when there are fewer normal dice than surge dice do
  the remaining marks go on Hunger dice.
- Order on the receipt and in the preview: plain normal dice, then surge-marked normal dice, then Hunger dice
  (surge-marked Hunger dice last). Normal dice (surge ones included) are numbered 1, 2, 3… in that order, so
  `willpower 3` can pick a surge die. Hunger dice are never numbered or re-rolled by `willpower`.
- The pool line names it: "Dexterity 3 + Stealth 2 + Blood Surge 2".

## Preview

While a surge waits, typing a roll previews the bigger pool: numbered normal dice, surge dice marked, Hunger dice
with their "!" mark, and the line "Blood Surge +2". The preview's accessible name says the same
("3 normal dice, 2 of them Blood Surge, and 2 Hunger dice").

## Undo, reroll, willpower

Each undo step remembers the surge state before its command, as it already remembers the last roll.

| After | `undo` | `reroll` |
| --- | --- | --- |
| `bloodsurge` | Hunger back as before; nothing waits | Rouse die rolled again from the same Hunger; the bonus waits once (not twice) |
| a surged roll | roll gone; the surge waits again | same pool with the same surge dice, rolled fresh, free; nothing waits after |
| `willpower` on a surged roll | Willpower back; the surged roll is the last roll again | the Willpower re-roll runs again from the surged roll |

`willpower` on a surged roll may pick surge dice that are normal dice (by number or automatically if failed).

## Not in scope

The Blood Potency "re-roll a Rouse die" benefit, and Blood Surge on discipline rolls.

## Tests (one per rule, where the rule lives; Hunger dice and Willpower basics are already covered)

- dice: surge marks (normal first, spill to Hunger), ordering, numbering includes surge dice.
- rules data: surge dice by Blood Potency, all 11 levels.
- command: parse `bloodsurge` / `blood surge` / `bs`; `planPool` with a surge; Tab `bs`; help line.
- run-command: the Rouse die (rise, hold, Hunger 5), the bonus size, "already waiting", a roll with a surge.
- roll log (shell): used once; kept through non-rolls; per character; every row of the undo/reroll table; the chain
  surge → roll → willpower → undo → undo → undo.
- preview and receipt marks (shell, one test each).
