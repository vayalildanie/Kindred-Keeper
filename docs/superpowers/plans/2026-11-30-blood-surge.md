# Blood Surge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (chosen: native). Steps use `- [ ]`.

**Goal:** `bloodsurge` / `bs`: a Rouse die plus Blood Potency surge dice that wait for the next dice-pool roll,
water-tight through `undo`, `reroll` and `willpower`, shown in the preview and on the receipt.

**Architecture:** Pure rules in `src/lib/rules/` (`dice.ts` splits and marks the pool, `blood-surge.ts` reads the
surge size, `command.ts` parses and previews, `run-command.ts` runs). The waiting surge lives in the roll log
(`use-roll-log.ts`) per character, and each undo step records the surge state before its command.

**Spec:** `docs/superpowers/specs/2026-11-30-blood-surge-design.md` (approved 2026-11-30).

## Global Constraints

- Part of **Kindred-Keeper version 1.02** (commits `Kindred-Keeper version 1.02 - …`, trailer
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), on branch `v1.02`; no push.
- Test first; `npm run check` green per task; `npm run test:e2e` before the last commit.
- Messages verbatim: "Blood Surge is already waiting"; receipt "Blood Surge: rolled N. Hunger rises to H. +S dice on
  your next roll" / "Hunger holds at H" / "Hunger 5: frenzy risk"; pool part "Blood Surge S"; preview line
  "Blood Surge +S"; preview name "3 normal dice, 2 of them Blood Surge, and 2 Hunger dice".
- Surge size by Blood Potency from `RULES.bloodPotency[bp].surge` (0→1, 1–2→2, 3–4→3, 5–6→4, 7–8→5, 9–10→6).

## Review Focus

1. A surge at Hunger 4 whose Rouse die raises Hunger to 5: the next roll's Hunger dice use 5, and the bonus still applies.
2. A pool smaller than Hunger with a surge (Hunger 4, `2` + surge 2): surge marks spill onto Hunger dice; `willpower` can't pick them.
3. `reroll` of a surged roll twice in a row: the same pool size each time, and nothing waits afterwards.
4. `clear` and `help` between a surge and a roll leave the surge waiting.
5. Character A surges, switch to B (B's roll has no surge), back to A: A's surge still waits.

---

### Task 1: Pool split and surge marks (`dice.ts`, `blood-surge.ts`)

**Produces:** `Die.surge?: true`; `splitPool(total, hunger, surge): { normal; hunger; surgeNormal; surgeHunger }`
(hunger = min(hunger, total); surgeNormal = min(surge, normal)); `newRoll(pool, hunger, difficulty, rng?, surge = 0)`
where `pool` includes the surge dice; dice ordered plain normal, surge normal, plain Hunger, surge Hunger, each
group highest first; `surgeDice(bloodPotency: number): number` (clamped 0–10).

- [ ] Tests (`tests/unit/rules/dice.test.ts`, `tests/unit/rules/blood-surge.test.ts`): splitPool(7,2,2) →
  {normal 5, hunger 2, surgeNormal 2, surgeHunger 0}; splitPool(4,4,2) → {0,4,0,2}; splitPool(5,4,2) → {1,4,1,1};
  newRoll(5,2,0,seq(3,9,7,4,6),2): dice order and marks `[n,n,s,s… ]` as specified, `normalIndexes` counts surge
  dice; surgeDice for all 11 levels and -1/12 clamped. RED → implement → GREEN; commit.

### Task 2: The command (`command.ts`, `run-command.ts`)

**Produces:** `Command` `{ kind: "bloodsurge" }`; `ALIASES.bs = "bloodsurge"`; `COMMAND_NAMES` + "bloodsurge";
help line `bloodsurge · bs        Rouse die; +dice by Blood Potency on your next roll`;
`planPool(input, sheet, surge = 0): PoolPlan & { surge; surgeNormal; surgeHunger }` with parts + "Blood Surge S";
`RunContext.surge?: number` (waiting dice); `LogEntry.surge?: number` (dice a `bloodsurge` leaves waiting).

- [ ] Tests: parse `bloodsurge`, `blood surge`, `BS`; Tab `bs` → `bloodsurge`; planPool with surge 2 (total,
  split, parts); run-command: Rouse die 3 raises Hunger and leaves `surge` = table size (fixture BP), die 8 holds,
  Hunger 5 warns and still leaves the surge, `ctx.surge > 0` → "Blood Surge is already waiting" with no text change,
  a roll with `ctx.surge` 2 has pool + 2 dice, marks, and the "Blood Surge 2" part. RED → GREEN; commit.

### Task 3: The roll log keeps the surge water-tight (`use-roll-log.ts`, `undo-stack.ts`)

**Produces:** `RollLog.surge: number` (waiting for the active character, from state so render can read it);
`Step.surgeBefore: number`; `ROLLS` + "bloodsurge".

- [ ] Shell tests (`tests/unit/neon/blood-surge.test.tsx`), crypto mocked to fixed faces:
  used once (surge, roll, roll → second roll smaller); kept through `hunger 3`, `rouse`, `clear`, `help`
  (Focus 4); refused twice; per character (Focus 5); undo surge → Hunger back, next roll unsurged; undo surged roll →
  next roll surged; reroll surge → Hunger from the same start, surged once; reroll surged roll twice → same size,
  then nothing waits (Focus 3); willpower picks a surge die (`willpower 3` on a 3-normal surged roll changes the
  marked die); the chain surge → roll → willpower → undo ×3 returns Hunger, Willpower and receipts to the start;
  Hunger 4 surge rising to 5 (Focus 1). RED → GREEN; commit.

### Task 4: Preview and receipt show it

- [ ] Shell tests: with a surge waiting, typing `dex + stealth` previews 7 dice: normal "?" tiles numbered 1–5,
  two marked surge, 2 Hunger; name "5 normal dice, 2 of them Blood Surge, and 2 Hunger dice"; line "Blood Surge +2";
  Focus 2 preview names the spill ("… and 4 Hunger dice, 2 of them Blood Surge"). Receipt: surge tiles carry class
  `s` and the aria-label marks them "(Blood Surge)". `neon-shell.tsx` passes `log.surge` to `planPool` for typing
  and chips. RED → GREEN; commit.

### Task 5: Docs and final checks

- [ ] HELP in `docs/CHARACTER-FORMAT.md` if commands are listed; `src/lib/rules/AGENTS.md` rules; ROADMAP "Now";
  README version paragraph; `docs/superpowers/README.md` row. `npm run check`, `npm run test:e2e`, then a fresh
  whole-branch review of the Blood Surge commits; commit.
