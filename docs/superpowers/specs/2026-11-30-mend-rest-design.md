# Mend and Rest (part of Kindred-Keeper version 1.02)

Status: approved by the owner and built (2026-11-30), in 1.02. Relayed from a side session
where the owner approved the shape; this document is the formal version.

## Why

Today Health and Willpower damage only go down through the manual `heal N` command or taps. V5 has two ordinary
ways to recover: a vampire **mends** superficial Health by spending blood (a Rouse check), and **rests** to
recover superficial Willpower. Both should be one command, safe with `undo` and `reroll`.

## `mend`: heal superficial Health with blood

- `mend`: one Rouse check (1–5 raises Hunger, as `rouse`), then heals superficial Health by the mend amount.
- `mend 2`, `mend 3`: up to that many Rouse checks in a row, each followed by its heal; stops early once no
  superficial damage is left, so no Rouse is wasted.
- **Mend amount by Blood Potency**, from the `mend` column of `src/lib/sheet/data/rules.json`:
  BP 0–1 → 1, 2–3 → 2, 4–7 → 3, 8–9 → 4, 10 → 5 superficial Health per mend.
- No superficial Health damage: "No superficial Health damage to mend"; nothing rolled, nothing changed.
- Aggravated Health damage is untouched (a later `mend agg` could cover it).
- Hunger 5: like `rouse` and `bloodsurge` today: the die still rolls, the receipt warns "frenzy risk", and it still
  heals. With `mend 2`, a check that hits Hunger 5 does not stop the next one (same as `rouse 2`).
- Receipt: "Mend: rolled 3, 8. Hunger rises to 3. Health: 1 superficial left (healed 2)".
- Undo gives back both the Hunger and the damage. Reroll rolls the Rouse die (or dice) again from the same start,
  like `rouse`. Works while locked (play values). A waiting Blood Surge keeps waiting.

## `rest`: recover superficial Willpower

- `rest`: heals superficial Willpower by the **higher of Composure or Resolve**. No dice.
- `rest 2`: heals 2 instead (a Storyteller's ruling); never more than the superficial damage there is. `rest 0` is
  refused ("Rest at least 1"), and `mend agg` explains that mend heals superficial damage only.
- Receipt: "Rest: Willpower recovers 3 (Resolve 3). 0 superficial left". With a number:
  "Rest: Willpower recovers 2 (your number). 1 superficial left".
- No superficial Willpower damage: "No superficial Willpower damage to recover"; nothing changes.
- Aggravated Willpower is untouched.
- Undo works; `reroll` after `rest` says to use undo (nothing was rolled).
- V5 allows it once per game session, but the app can't know when a session starts, so it trusts the player and
  never blocks a second `rest`.
- A separate word, because `willpower 2` already means "re-roll die 2".

## Aliases and completion

No aliases for now: `m` and `re` sit close to `melee` and `resolve`, and Tab should keep completing those
(traits complete before command names, so `mel` → melee, `men` → mend, `res` → resolve, `rest` stays as typed;
`me` matches both medicine and melee, so it completes nothing).
They can join `ALIASES` later in one line each. Both words join `COMMAND_NAMES` and the help list.

## Wording

"dice" is fine for one die everywhere ("+1 dice"); no change.

## Not in scope

Mending aggravated damage, healing during the day, and limits per scene or session.

## Tests (one per rule, where it lives; not repeating Rouse or undo basics already covered)

- rules: mend amount for all 11 Blood Potency levels.
- command: parse `mend`, `mend 2`, `mend 3`, `rest`, `rest 2`; refuse `mend 4` and `mend 0`; Tab `men` → mend,
  `mel` → melee.
- run-command: mend heals by the table and raises Hunger on 1–5; `mend 3` stops early when the damage runs out
  (fewer dice than asked); no superficial damage → message, no die; aggravated untouched; Hunger 5 warns and heals;
  rest by the higher of Composure or Resolve; `rest 2`; capped at the damage there is; nothing to recover → message.
- roll log (shell): undo of `mend` restores Hunger and Health; reroll of `mend` starts from the same Hunger and
  damage; `rest` then `reroll` says use undo; `mend` while locked works; a waiting Blood Surge survives `mend`.
