# src/lib/rules: dice and the command line

The V5 rules the app plays by, and the command line that drives them. Pure TypeScript: given text, a sheet and a
random source, everything here returns a result; nothing here touches storage or React.

## The flow

```
typed text ──parseCommand──▶ Command ──runCommand──▶ { entry (a receipt), text? (new YAML) }
              (command.ts)                (run-command.ts, uses dice.ts and lib/sheet/edit.ts)
```

The roll log in `src/components/neon/use-roll-log.ts` calls these and saves the new text together with the
command's receipt (1.05: receipts live in the character file; `undo` is `undoLast` in `src/lib/sheet/changes.ts`).

## Files

| File | What it does |
| --- | --- |
| `aliases.ts` | 1.07: single source of truth for the 9 three-letter attribute aliases (`ATTRIBUTE_ALIASES`), 27 skill aliases (`SKILL_ALIASES`: 23 three-letter + 4 four-letter `inti`, `perf`, `pers`, `stre`), `resolvePoolTrait` (exact Disciplines only), `expandSkillToken` (live expansion on `,`, `)`, space), and `completePoolToken` (Tab). 1.14: `disciplineRollName`, a Discipline's name as a roll takes it (Powers' tap). |
| `command.ts` | `parseCommand`, `ALIASES` (`r` rouse, `rr` reroll, `u` undo, `wp` willpower, `bs` bloodsurge; add one per line), `completeAt` / `completeLast` (Tab), `addTrait` (a tapped trait name joins `(a, b)`), `addDiff` (the Diff chip: adds or raises the last roll's difficulty; null when it isn't a roll), `diffNumber` (where its digits are), `planPool` (live dice preview for `(pool)`; `() diff N` plans 0 dice), `QUICK_POOLS` (the three fixed pool chips), `HELP_LINES`. A typed pool + specialty stops at 30 dice (Blood Surge dice come on top); `xp` adds at most 100. |
| `blood-surge.ts` | `surgeDice` and `mendAmount`: Blood Surge dice and Health mended, by Blood Potency, from the rules table. |
| `dice.ts` | `newRoll` (normal dice, then Hunger dice = min(Hunger, pool); Blood Surge dice marked, normal ones first), `splitPool`, `summarizeRoll` (successes, criticals, messy criticals, bestial failures), `autoPicks` and `rerollNormal` for Willpower. |
| `run-command.ts` | `runCommand`: rolls (including `specialty` and atomic inline `bs`), Rouse checks (one shared `rouseDie`), `bloodsurge`, `mend`, `rest`, `willpower`, Hunger, feeding, damage, stains, Humanity, experience. Returns a receipt and, when a value changed, the new text. |
| `receipt-entry.ts` | 1.05: between a saved receipt and one on screen. `toReceipt` (a command's result plus its `changes` → a `SavedReceipt`), `toEntry` (back to a screen receipt), `lastRollFrom` and `waitingSurge` (the last roll and a waiting Blood Surge, read from the receipts), `nextNo`, `stamp`. |
| `odds.ts` | 1.12: a roll's chances, counted exactly over the ten faces, never simulated. `chances(normal, hunger, difficulty, kept)`, `poolOdds` (a typed pool; null without a difficulty), `oddsText` (whole numbers out of 100). Outcomes follow `summarizeRoll`. |
| `willpower.ts` | 1.12: the one rule for a Willpower re-roll, shared by the command, the preview and the chip. `planWillpower` (the dice, or why it can't run), `previewWillpower` (from typed text), `suggestWillpower` (the line the chip writes, and what to select), `willpowerOdds` (kept dice stay fixed). |
| `ratings.ts`, `vitals.ts` | Damage box helpers used by the Core page. |
| `xp.ts` | Experience costs: `priceChanges(before, after)` lists what a change buys (attributes, skills, specialties, Disciplines, rites, Blood Potency, advantages, and flaws at 0), `costOfAdding` (1.13: what one more advantage would add to the session), `costOfEntry` (1.14: what one entry's dots have cost in the session), `nextSpecialtyCost` (1.14: 0 or 3), `totalCost`, `disciplineRate` (5 in clan, 6 Caitiff, 7 otherwise), `TRAIT_COSTS` (the table Advance shows). |

## Rules as implemented

- Since 1.07, every dice-pool roll is parenthesized with comma-separated terms (`(dex, stealth)`, `(dex, stealth, -2)`,
  `(6)`, `(cha, dominate)`), and modifiers follow `)` joined by `+` in any order: `(dex, stealth) diff 3`,
  `(dex, stealth) specialty + bs + diff 2`, `(dex, stealth) diff 2 + rouse`. Bare rolls (`dex + stealth`, `6`,
  `roll dex`) and `+` inside `(...)` are refused. `rouse [1-3]` beside a pool is still a non-rolling reminder.
- A word in a pool is tried in this order (`resolvePoolTrait` in `aliases.ts`): attribute, skill, Discipline, alias or skill prefix, then
  (1.14 patch) merits, backgrounds, loresheets and flaws by full name. Brackets in a name are a note and are left out; of two entries with
  one name, the standard spelling wins (a capital first, no hyphens), else the first listed. A flaw's dots are taken off the pool, which
  never drops below 1 die. A minus before a name (`-haven`) is refused; a typed penalty is a number. `advantageRollName` is what a tap writes: the name, or a number when another entry holds the name.
- `specialty`: adds +1 die (at most 1 per roll) when at least one Skill in the pool has an entry in
  `sheet.specialties`; refused otherwise. The bonus die joins `pool` before Hunger replacement and Willpower numbering.
- Inline `bs` (`(pool) bs`): refused if a standalone Blood Surge is already waiting; otherwise rolls 1 Blood Surge
  Rouse die first, updates Hunger if 1–5, and rolls `pool + surge` at the post-Rouse Hunger in one combined `roll`
  receipt carrying both `roll` and `rouse`.
- `redo`: reverts `undo` via `redoReceipt` in `src/lib/sheet/changes.ts` and the per-character stack in
  `use-roll-log.ts`, restoring the exact undone `SavedReceipt` and dice without re-rolling.
- A pool's Hunger dice are the character's current Hunger, capped at the pool size.
- `willpower`: 1 superficial Willpower; re-rolls up to 3 normal dice (the highest failed ones, or the ones picked
  by number); never a Hunger die; once per roll; refused as Impaired when every Willpower box is damaged.
- `reroll` is free: it undoes the last roll and runs the same command again (in the roll log, not here).
- Rouse check: 1–5 raises Hunger; at Hunger 5 it warns of frenzy instead.
- `bloodsurge`: one Rouse die, then surge dice by Blood Potency (BP 0 +1, 1–2 +2, 3–4 +3, 5–6 +4, 7–8 +5, 9–10 +6)
  wait for the character's next dice-pool roll; one at a time. Since 1.05 what waits is read from the receipts
  (the newest roll or `bloodsurge` decides), so `undo` and `reroll` restore it with the file.
- `mend [1-3]`: one Rouse die per mend, each healing superficial Health by Blood Potency (BP 0–1 1, 2–3 2, 4–7 3,
  8–9 4, 10 5); stops once no superficial damage is left; aggravated untouched.
- `rest [N]`: recovers superficial Willpower by the higher of Composure or Resolve (or N), up to the damage there is.
  No dice; never blocked (the app can't know when a game session starts).
- `mend agg`: three Rouse dice heal 1 aggravated Health (Hunger 5 warns of frenzy and still heals); `rest agg`:
  1 aggravated Willpower, no dice. Neither takes a number: run it again for more.
- 1.08: `heal` is gone; healing is `mend` / `rest` (or tapping the boxes on Core). Old `heal` receipts still undo.
- `remorse`: one normal die per empty Humanity box (10 − Humanity − stains, at least 1), never Hunger dice; any
  success clears the stains, none costs 1 Humanity (stains clear either way). Refused with no stains. The roll log
  leaves no roll for `willpower` after it.
- Experience (spending session, `xp.ts`): every level in between is charged (attribute × 5, skill × 3, Discipline
  × 5 / 6 / 7, Blood Potency × 10); a new specialty 3, but the first in Academics, Craft, Performance or Science is free when the skill has a dot and began the
  session with none (1.14); a ritual, ceremony or formula level × 3 (none without a
  level); since 1.05 part B, as many new rites as Discipline dots gained are free (the highest levels first,
  "(free with a dot)"); an advantage 3 per dot, by its name's total over merits, backgrounds and loresheets (1.13), so moving
  one between them is free. A new flaw is listed at 0 (1.13). Lowering, powers, play values, maximums and clan are free.
- `;` chains commands (`(3); rouse; dmg 1`). The roll log runs each part in turn from the text the part before left,
  each with its own receipt and undo step; a failing part doesn't stop the rest. `splitLast` gives the preview, Tab
  and a tapped trait the part being typed.

## May import

`src/lib/sheet/` only.

## Rules that bite

- Dice take an injected `rng`, so tests are exact. Never call `Math.random` here.
- New commands: parse in `command.ts`, run in `run-command.ts`, a help line in `HELP_LINES`, the name in
  `COMMAND_NAMES` for Tab. Tests: `tests/unit/rules/`.
- Dice, damage and prices are checked against a second copy of the V5 rules in `tests/support/`, typed from the rules and not
  from this code. Changing a rule means changing both. A new command also joins `tests/unit/neon/command-sequences.test.tsx`.
