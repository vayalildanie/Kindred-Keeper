# Spending Experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a "Spend experience" switch on Advance. While it is on, any raise on any tab is charged by the V5 table. One
undo takes back the dot and its XP together. Advance shows the session list and the full cost table, and a header
chip shows on every page while spending.

**Architecture:**
- **Pricing** is a pure function in `src/lib/rules/xp.ts`. It compares two `Sheet`s and returns what was bought.
- **The store** (`use-active-sheet.ts`) keeps a spending session (the start sheet and the `spent` total at that
  moment). While a session is on, every `build()` change rewrites `experience.spent` in the same edit, as
  start spent + the price of start → new.
- **Pages** read that same comparison to show the session list.

**Tech Stack:** Next 16 static export, React 19 + React Compiler, `yaml`, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-xp-spending-design.md`

## Global Constraints

- **Branch:** `feat/xp-spending`, cut from `main`.
- **Costs** (sum every level in between): attribute new level × 5; skill new level × 3 (a new skill's level 1 is 3);
  new specialty 3; Discipline new level × 5 in clan, × 7 other, × 6 Caitiff; ritual, ceremony and formula level × 3;
  advantage (merit, background, loresheet) 3 per dot; Blood Potency new level × 10.
- **Discipline rate:**
  - **5:** the clan's own (`inClanDisciplines`), or Thin-blood Alchemy for a thin-blood;
  - **6:** any Discipline for a Caitiff;
  - **7:** everything else, including a clan the app doesn't know and a Storyteller-made Discipline.

  Use the clan in the *after* sheet.
- **Never charged:** lowering, play values, maximums, clan, experience earned, Discipline powers, flaws.
- **Copy, exact:**
  - switch: `"Spend experience"` (`aria-pressed`);
  - locked hint: `"Unlock editing (More) to spend experience."`;
  - session heading: `"This session"`;
  - a line: `` `${label} · ${cost} XP` `` or `` `${label} · no level, not charged` ``;
  - total: `` `Total ${n} XP` ``;
  - empty session: `"Nothing bought yet. Raise a trait on Core or Powers."`;
  - cost card: `"Trait costs"`;
  - chip: `` `Spending XP · ${left} left` `` or `` `Spending XP · ${-left} over` ``;
  - Advance page-head line: `"Turn on Spend experience, then raise traits on any tab. Experience earned is yours to change here."`.
- **Labels, exact:**
  - `"Strength 3 → 5"`, `"Animal Ken 0 → 1"`, `"Dominate 4 → 5"`, `"Blood Potency 3 → 4"`, `"Resources 3 → 4"`;
  - `"Specialty: Occult (Blood Magic)"`;
  - `"Ritual: Ward against Ghouls"`, `"Ceremony: …"`, `"Formula: …"`.
- **No file-format change.** Only `tracking.experience.spent` changes. No Python change.
- **Project rules:** never rewrite the file wholesale; React Compiler rules; test first; `npm run check` and
  `npm run test:e2e` green. Commit on the branch; never push.

## Review Focus

1. **Undo after a purchase** puts the dot and `spent` back together, in one step. Pinned in Task 3.
2. **Locking, switching character or importing while spending** turns the switch off, and unlocking doesn't resume
   it. Pinned in Task 3.
3. **Rates by clan:** a thin-blood pays 5 for Alchemy and 7 for Auspex; a Caitiff pays 6; an unknown clan pays 7.
   Pinned in Task 1.
4. **Spending past what's left** still applies the raise, and Advance shows "overspent". Pinned in Task 4.
5. **Tapping the 5th dot straight from 3** charges both levels (4 and 5). Pinned in Tasks 1 and 3.

---

### Task 1: Pricing (`src/lib/rules/xp.ts`)

**Files:** Create `src/lib/rules/xp.ts`, `tests/unit/rules/xp.test.ts`.

**Interfaces:**
- Produces:
  - `export interface Purchase { label: string; cost: number | null }`. `cost` is null when it can't be priced, for
    example a rite with no level.
  - `export function disciplineRate(key: string, clan: Clan): 5 | 6 | 7`
  - `export function priceChanges(before: Sheet, after: Sheet): Purchase[]`, in this order: attributes, skills,
    specialties, Disciplines, rites, Blood Potency, advantages; within a group, in the after sheet's order.
  - `export function totalCost(ps: readonly Purchase[]): number`, which sums the non-null costs.
  - `export const TRAIT_COSTS: readonly { trait: string; cost: string; note?: string }[]`. These are the spec's
    table rows in order. The Oblivion ceremony row has `note: "not in the core table; priced like rituals"`.

- [ ] **Step 1: Write the failing tests** (build sheets with `open()` / `sheetText` / `disciplinesSection` from
  `tests/unit/sheet/open.ts`, raising values by text replace):

```ts
it("attributes and skills sum every new level", () => {
  // Strength 3 → 5 = 4×5 + 5×5; Animal Ken 0 → 1 = 3
  expect(priceChanges(before, after)).toEqual([{ label: "Strength 3 → 5", cost: 45 }, { label: "Animal Ken 0 → 1", cost: 3 }]);
});
it("Discipline rates: in clan 5, other 7, Caitiff 6, thin-blood Alchemy 5 / Auspex 7, unknown clan 7, Storyteller-made 7", () => {
  expect(disciplineRate("presence", toreador)).toBe(5);
  expect(disciplineRate("dominate", toreador)).toBe(7);
  expect(disciplineRate("dominate", caitiff)).toBe(6);
  expect(disciplineRate("thin_blood_alchemy", thinBlood)).toBe(5);
  expect(disciplineRate("auspex", thinBlood)).toBe(7);
  expect(disciplineRate("presence", moonborn)).toBe(7);
  expect(disciplineRate("bloodlust", toreador)).toBe(7);
});
it("a Discipline raised 3 → 5 in clan costs 4×5 + 5×5", () => expect(totalCost(priceChanges(dom3, dom5))).toBe(45)); // Tzimisce
it("Blood Potency 3 → 4 costs 40", () => expect(priceChanges(bp3, bp4)).toEqual([{ label: "Blood Potency 3 → 4", cost: 40 }]));
it("a new specialty costs 3; an advantage 3 per dot", () => {
  expect(priceChanges(noSpec, withSpec)).toEqual([{ label: "Specialty: Occult (Blood Magic)", cost: 3 }]);
  expect(priceChanges(res3, res4)).toEqual([{ label: "Resources 3 → 4", cost: 3 }]);
});
it("rites: level × 3; no level is listed but not charged", () => {
  expect(priceChanges(noRite, ritual2)).toEqual([{ label: "Ritual: Ward against Ghouls", cost: 6 }]);
  expect(priceChanges(noRite, ritualNoLevel)).toEqual([{ label: "Ritual: Blood Walk", cost: null }]);
});
it("never charged: lowering, play values, maximums, clan, earned, powers, flaws", () => {
  for (const [a, b] of [[str3, str2], [hunger1, hunger3], [noPower, withPower], [earned10, earned20], [noFlaw, withFlaw]]) {
    expect(priceChanges(a, b)).toEqual([]);
  }
});
it("TRAIT_COSTS lists the eleven rows, ceremonies flagged", () => {
  expect(TRAIT_COSTS).toHaveLength(11);
  expect(TRAIT_COSTS.find((r) => r.trait === "Oblivion ceremony")?.note).toBe("not in the core table; priced like rituals");
});
```
(The implementer builds each named sheet from `sheetText` with the one value changed.)

- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/rules/xp.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the four exports. Specialties are compared per skill by name: each name in after that is
  not in before is one purchase. Advantages are compared by name across merits, backgrounds and loresheets, from 0
  when new. Rites are compared by name within each Discipline's lists.
- [ ] **Step 4: Run and watch them pass.** Same command. Expected: PASS.
- [ ] **Step 5: Commit** `git add src/lib/rules/xp.ts tests/unit/rules/xp.test.ts && git commit -m "feat: price what a sheet change buys, by the V5 experience table"`

### Task 2: Blood Potency becomes editable

**Files:**
- Modify: `src/lib/sheet/edit.ts`, `src/lib/character/use-active-sheet.ts`, `src/components/neon/pages/powers-page.tsx`
- Test: `tests/unit/sheet/edit.test.ts`, `tests/unit/character/use-active-sheet.test.ts`,
  `tests/unit/neon/powers-page.test.tsx`

**Interfaces:**
- Produces:
  - `setBloodPotency(text: string, value: number): string` in `edit.ts`. It splices top-level `blood_potency:` the
    way `setClan` does, keeping any comment on the line.
  - `SheetActions.setBloodPotency(value: number): void`, a `build()` change clamped to 0–10, with tap label
    `` `Blood Potency ${n}` ``.

- [ ] **Step 1: Write the failing tests**
  - **edit:** `setBloodPotency(as104("name: A\nclan: B\nblood_potency: 1   # starts at 1\n"), 2)` contains `blood_potency: 2   # starts at 1`.
  - **store:** unlocked, `setBloodPotency(3)` sets it to 3 and adds a tap labelled "Blood Potency 3". Locked, nothing changes.
  - **Powers:** unlocked, the Blood Potency card has buttons "Raise Blood Potency" and "Lower Blood Potency". A
    click on Raise makes the big number 2 (Marguerite starts at 1). Locked, neither button exists.
- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/sheet/edit.test.ts tests/unit/character tests/unit/neon/powers-page.test.tsx`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The Blood Potency card's `aside` holds the two buttons, only while unlocked, in the same
  `.step` markup as Advance's Earned card.
- [ ] **Step 4: Run and watch them pass.** Same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: Blood Potency can be raised or lowered while unlocked"`

### Task 3: The spending session in the store

**Files:** Modify `src/lib/character/use-active-sheet.ts`. Test: `tests/unit/character/use-active-sheet.test.ts`,
`tests/unit/neon/undo-history.test.tsx`.

**Interfaces:**
- Consumes: `priceChanges`, `totalCost` (Task 1); `setTracked` (`edit.ts`).
- Produces:
  - `ActiveSheet.spending: { start: Sheet; startSpent: number } | null`
  - `SheetActions.setSpending(on: boolean): void`. Turning it on while locked does nothing. On, it stores the
    current sheet and `spent`; off, it clears them.
  - While `spending` is set, `build(change, label)` passes `change` on, then rewrites `experience.spent` in the same
    text as `startSpent + totalCost(priceChanges(start, newSheet))`.
  - `setLocked(true)`, `switchTo`, `reload` and a new character all set `spending` to null.

- [ ] **Step 1: Write the failing tests** (store tests with `renderHook`, Marguerite: Strength 1, experience 15/15):

```ts
it("spending: a raise charges and writes spent in the same tap; undo takes both back", async () => {
  act(() => loaded(result).actions.setSpending(true));
  act(() => loaded(result).actions.setTrait("attributes", "strength", 3)); // 2×5 + 3×5 = 25
  expect(loaded(result).sheet.tracking.experience.spent).toBe(40);
  expect(loaded(result).taps.at(-1)!.before).toContain("experience: { earned: 15, spent: 15 }");
});
it("lowering a raise from this session refunds; lowering below the start is free", ...); // 3 → 2 gives spent 25; 1 → … stays
it("switch off: raises are free", ...);
it("locking, switching character or reloading turns spending off; unlocking doesn't resume it", ...);
it("locked: setSpending(true) does nothing", ...);
```
In `undo-history.test.tsx`: with spending on, tap Strength to 3 on Core, then type `undo`. Strength is back to 1 and
spent is back to 15, in one undo.

- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/character tests/unit/neon/undo-history.test.tsx`. Expected: FAIL (`setSpending` missing).
- [ ] **Step 3: Implement.** Keep `spending` in the store snapshot, never in storage.
- [ ] **Step 4: Run and watch them pass.** Same command, then `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: a spending session charges raises by the experience table"`

### Task 4: Advance: the switch, the session list, the cost table

**Files:** Modify `src/components/neon/pages/advance-page.tsx`, `src/app/neon.css`. Test:
`tests/unit/neon/advance-more.test.tsx`.

**Interfaces:**
- Consumes: `spending`, `setSpending` (Task 3); `priceChanges`, `totalCost`, `TRAIT_COSTS` (Task 1).

- [ ] **Step 1: Write the failing tests**
  - **The switch:** unlocked, a button "Spend experience" has `aria-pressed="false"`; clicking it makes it "true".
    Locked, it is disabled and the page shows "Unlock editing (More) to spend experience.".
  - **The session list:** with spending on and Strength raised 1 → 3 through the store, the region "This session"
    shows "Strength 1 → 3 · 25 XP" and "Total 25 XP". Before any raise it shows "Nothing bought yet. Raise a trait
    on Core or Powers.".
  - **The cost table:** a region "Trait costs" lists all 11 rows, including "Oblivion ceremony" with its note.
  - **The old card is gone:** "Coming later" and "Raise a stat" no longer appear.
  - **Overspent (Review Focus 4):** earned 15 and spent 15, raise Strength 1 → 3 while spending. Left shows -25 and
    "overspent".
- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/neon/advance-more.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The page-head line is the exact copy above.
  - The switch sits in a card above Earned, Spent and Left.
  - The "This session" card shows only while spending is on.
  - "Trait costs" is always shown, full width.
- [ ] **Step 4: Run and watch them pass.** Same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: Advance gets the spend switch, this session's purchases and the cost table"`

### Task 5: The header chip, browser test, docs

**Files:**
- Modify: `src/components/neon/neon-shell.tsx`, `src/app/neon.css`, `tests/unit/neon/shell.test.tsx`,
  `tests/e2e/neon.spec.ts`
- Modify (docs): `AGENTS.md`, `docs/ROADMAP.md`, `docs/HANDOFF.md`, `docs/AGENT-CONTEXT.md` (the V5 rules section
  gets the cost table), `src/components/neon/AGENTS.md`, `src/lib/rules/AGENTS.md` (`xp.ts`),
  `docs/superpowers/README.md`

**Interfaces:** Consumes `spending` (Task 3) and the shell's `setPage("advance")`.

- [ ] **Step 1: Write the failing tests**
  - **shell:** with spending off, there is no button named /^Spending XP/. With it on, a button "Spending XP · 0
    left" is in the header on Core; clicking it shows the Advance page; after an overspend it reads "Spending XP ·
    25 over".
  - **e2e:** with Marguerite, unlock, turn on Spend experience on Advance, raise Strength on Core, back on Advance:
    "Strength 1 → 2 · 10 XP" is shown and Spent is 25.
- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/neon/shell.test.tsx`, then `npx playwright test tests/e2e/neon.spec.ts -g "Spend"`. Expected: FAIL.
- [ ] **Step 3: Implement** the chip (`.chip.hot` style, in the header beside Hunger), then the docs.
- [ ] **Step 4: Full gates.** Run `npm run check` and `npm run test:e2e`. Expected: green. A visual baseline (Core) may change because of the header; look at the diff before updating it.
- [ ] **Step 5: Commit** `git commit -m "feat: a Spending XP chip on every page; docs for spending experience"`
