# Spending experience (design, 2026-12-03)

## Why

Players with experience to spend should be able to buy raises in the app, on whichever tab the trait lives, while
editing is unlocked, and have the cost come off their experience by the V5 rules. Fixing a sheet or building a new
character must stay free. This is the first step of the unlocked editing work; choosing powers on Powers is the next
design and builds on it.

## Owner decisions (2026-12-03)

- **A "Spend experience" switch on Advance.** While it is on, a raise on any tab is charged by the table below. While
  it is off, edits are free (corrections, and character creation in 1.05).
- **Totals only in the file.** Spending changes `tracking.experience.spent`; no purchase log is written. The "This
  session" list lives only while the app is open.
- **The full trait-cost table is shown on Advance.**
- **Built to extend across tabs.** Charging happens in the one place every built-value change already goes through,
  priced by comparing the sheet before and after (approach 1 below), so any editor added later is charged with no
  extra work.
- XP is tracked; raises are never blocked (from the earlier "offer, never block" decision).

## Costs (the owner's table, plus one addition)

| Trait | Experience |
| --- | --- |
| Increase an attribute | new level × 5 |
| Increase a skill (a new skill too: level 1 costs 3) | new level × 3 |
| New specialty | 3 |
| Clan Discipline | new level × 5 |
| Other Discipline | new level × 7 |
| Caitiff Discipline | new level × 6 |
| Blood Sorcery ritual | ritual level × 3 |
| Oblivion ceremony | ceremony level × 3 (not in the owner's table; priced like rituals, flagged on the page) |
| Thin-blood formula | formula level × 3 |
| Advantage (merit, background, loresheet) | 3 per dot |
| Blood Potency | new level × 10 |

- **Raising several levels at once** charges every level in between (Strength 3 → 5 = 4×5 + 5×5 = 45).
- **Which Discipline rate:** in clan (`inClanDisciplines`) ×5; Caitiff ×6 for any Discipline; a thin-blood pays ×5
  for Thin-blood Alchemy and ×7 for anything else; any other clan pays ×7 out of clan. A clan the app doesn't know and
  a Storyteller-made Discipline are both ×7. The clan used is the character's clan at the moment of the change.
- **Not charged:** play values (Hunger, damage, Humanity, stains), maximums, clan, experience earned, Discipline
  powers (a new dot brings its power with it), flaws, and any lowering.

## How it works

### The switch and the session

- On Advance: a "Spend experience" switch (a toggle button, pressed or not). It can only be turned on while editing
  is unlocked. It turns off by itself when editing is locked, when you switch to or import another character, and
  when the app reloads.
- Turning it on starts a **spending session**: the store remembers the sheet and `spent` at that moment (the
  *start*).
- **Every built-value change while the session is on** (the store's `build()`) is priced by comparing the start sheet
  with the new sheet, using the costs above, trait by trait: the cost of going from the start level up to the new
  level, or nothing if the new level is at or below the start. `spent` is then written as start `spent` + that total,
  **in the same edit**, so one tap is one undo step and undo takes back the dot and its XP together.
- **Refunds and corrections follow from that.** Lowering something raised in this session lowers the total (a
  refund). Lowering below the start level, or raising back up to it, is free.
- **The "This session" list** on Advance is the same comparison, shown line by line: "Dominate 4 → 5 · 25 XP",
  "Strength 3 → 5 · 45 XP", and its total. It is derived from the current sheet, so undo, refunds and reloads of the
  page all stay consistent.
- **Never blocked.** If the total is more than what was left, the change still happens; "Left" goes red and says
  "overspent", as Advance does today.

### What you can raise in this build

- **Core:** attribute and skill dots (existing taps).
- **Powers:** Discipline dots on lit cards and the first dot from a dimmed row (existing taps).
- **Blood Potency:** new. While unlocked, the Blood Potency card on Powers gets − / + buttons (0 to 10), a build value
  through a new comment-preserving `setBloodPotency` edit, recorded as a tap.
- **Priced but not yet editable in the app:** specialties, advantages, rituals, ceremonies and formulae. Their costs
  are in the pricing now, so they are charged as soon as their editors exist.
- A ritual, ceremony or formula written without a level can't be priced: the session list shows it as "no level, not
  charged".

### On every page while spending

- A chip in the header, "Spending XP · N left", on every page, so nobody charges by accident. Tapping it opens
  Advance.

### Advance, rebuilt

```
ADVANCE                       [ Spend experience ]   (toggle; off while locked)
Earned 300 · Spent 110 · Left 190
THIS SESSION                  Dominate 4 → 5 · 25 XP
                              Strength 3 → 5 · 45 XP
                              Total 70 XP
TRAIT COSTS                   the table above
```

- The Earned, Spent and Left cards stay. The "Raise a stat: coming later" card is replaced by the session list
  (shown only while spending) and the cost table (always shown).
- The page-head line changes to say how spending works ("Turn on Spend experience, then raise traits on any tab.").

## Non-goals

- Choosing powers, amalgams and formulae on Powers (the next design). That design also settles whether the ritual
  or formula that comes with a new Blood Sorcery or Alchemy dot is free; until then every new rite is priced.
  - **Owner decisions for it (2026-12-03):** the unlocked Powers page carries the full list of powers for every
    Discipline at levels 1 to 5, plus Blood Sorcery rituals, Oblivion ceremonies and Thin-blood Alchemy formulae,
    bundled with the app so it works offline. Amalgams sit under their main Discipline with their other requirement.
  - **Sources:** only official V5 books published by Renegade Game Studios (the Corebook, the Players Guide, Blood
    Sigils, and Renegade's other sourcebooks such as Cults of the Blood Gods). Nothing from DriveThruRPG or the
    Storytellers Vault, and nothing from individual adventure modules. Every entry records its book and page; names,
    levels and requirements only, any description in our own words.
- A purchase log in the file; spending history beyond the open session.
- Editors for specialties, advantages, rituals, ceremonies and formulae.
- Buying off flaws; Blood Potency limits by generation; experience earned by play.
- Character creation's free dots (1.05), beyond leaving the switch off.

## Anti-goals

- Charging while the switch is off, or for play values.
- Blocking a raise because experience is short.
- Two undo steps for one purchase.

## Constraints

- **No change to the file format or either reader.** Only `experience.spent` (already in every file) changes.
- Every text change goes through `src/lib/sheet/edit.ts` and keeps comments and layout. A new `setBloodPotency`
  splices the top-level `blood_potency:` value and re-reads its result, like `setDisciplineDots`.
- **The pricing is pure** (no React, no storage) and lives in `src/lib/rules/` with its own tests.
- React Compiler rules. Test first; `npm run check` and `npm run test:e2e` green.
- Own-words text only; the cost numbers are game rules and may be shown.

## Approaches

- **Chosen: one check in the shared editing path, priced by comparing before and after.** Every tab's taps already go
  through the store's `build()`; pricing the difference there covers today's editors and any added later, and keeps
  one undo step per purchase.
- Dropped: each button prices its own raise (the rules copied per tab, two undo steps, every future editor must
  remember to charge).
- Dropped: a shop on Advance (doesn't match spending across tabs).

## Calls (correct any)

1. The switch is off after a reload, a lock, or a change of character; the session list goes with it.
2. The clan at the moment of a change sets the Discipline rate.
3. A clan the app doesn't know, and a Storyteller-made Discipline, pay the out-of-clan rate (×7).
4. Oblivion ceremonies cost level × 3, like rituals, with a note on the table that the owner's table doesn't list
   them.
5. Blood Potency gets − / + on its card while unlocked (it needs 0 to 10, more than five dots).
6. The header chip shows on every page while spending; tapping it opens Advance.
