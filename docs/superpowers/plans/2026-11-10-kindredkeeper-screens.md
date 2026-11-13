# KindredKeeper Screens (WP8) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every part of a 1.0.2 document has a place on the sheet: identity and clan, advantages, Powers, Story, Advance, Combat, and an Extra data panel, editable in Edit mode and read-only in Play mode, on desktop and phone.

**Architecture:** Two shared building blocks — `Field` (text/number/textarea that is an input in Edit mode and plain text in Play mode) and `EditableList` (rows with add/remove) — bound to the document through the data layer's `getAt`/`setAt`. Each screen is a controlled component `{ doc, locked, onChange(doc) }` wired by the shell to `useActiveCharacter`.

**Tech Stack:** Next.js 16.4.6, React 19.2.4, TypeScript strict, Tailwind v4, shadcn/ui (Base UI), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-05-kindredkeeper-document-design.md` §6 (Sheet UI); `docs/ROADMAP.md` (Test-driven UI method). Requires `2026-11-10-kindredkeeper-data.md` complete.

## Global Constraints

- Screens read and write only through `src/lib/progeny/document.ts` (`getAt`, `setAt`, capacities, `disciplineRating`, `xpAvailable`) and `labels.ts` (`labelFor`). No screen computes a derived value itself.
- Discipline dots come from `disciplineLevels`, never from the number of powers. Flaw levels and merit/power descriptions survive edits. Predator type exists once (`predatorType.name`).
- Lists have no fixed length; every list has "Add <thing>" and per-row "Remove <thing> <n>" buttons (Edit mode only).
- Play mode (`locked`): no inputs, no add/remove buttons, text rendered as plain text; rating controls disabled (non-dimmed). Dice still roll.
- Two-layer tests per screen (ROADMAP): behaviour in Vitest; layout invariants in Playwright on `desktop`, `phone`, `phone-webkit`, `tablet` — `expectNoHorizontalScroll`, `expectTapTargets(page, "<screen> button, <screen> a", isPhone ? 44 : 32)`.
- Colours: clan colour only via `clan`, `clan-text`, `clan-fg`; display headings `font-display`; tokens from `globals.css`. Nothing copied from `sanguinesheet.app`.
- Accessible: every input has a visible `<label>`; textareas auto-grow; headings are `h2` per card.
- TypeScript strict, no `any`; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A 2,000-character backstory or 200 relationships → textarea grows, page scrolls vertically, no horizontal scroll at 390px (Task 4).
2. Removing the last row of a list then adding one → no crash, new empty row, other rows' text untouched (Task 1).
3. Typing in a field then switching to Play mode mid-edit → value saved, shown as text (Task 1).
4. Changing clan → accent colour, bane text default and theme change together, and the old clan's colour never persists on `<html>` (Task 2).
5. XP spent greater than total typed by hand → field shows the error from the data layer, available never negative (Task 5).

---

### Task 1: `Field` and `EditableList`

**Files:** Create `src/components/form/field.tsx`, `src/components/form/editable-list.tsx`; tests `tests/unit/form/field.test.tsx`, `editable-list.test.tsx`; lab section `id="forms"`. Modify `playwright.config.ts`: add project `tablet` (`devices["Desktop Chrome"]`, viewport 768×1024); `isPhone` stays false for it; screenshot tests skip it.

**Interfaces:**
- `<Field label: string; value: string | number; kind?: "text" | "number" | "textarea"; locked: boolean; min?: number; max?: number; onCommit(next: string | number): void />` — commits on blur and Enter (not textarea); Play mode renders `<p>` with the label as `<span>`; number fields reject non-integers with an inline message.
- `<EditableList<T> label: string; itemLabel: string; items: T[]; locked: boolean; empty: () => T; renderItem(item: T, index: number, update: (next: T) => void): ReactNode; onChange(next: T[]): void />` — buttons "Add {itemLabel}", "Remove {itemLabel} {n}".

- [ ] Tests: commit on blur and Enter; Play mode has no textbox; remove-last-then-add (Review Focus 2); blur after switching `locked` commits (Review Focus 3); e2e `/lab#forms` layout invariants. RED → implement → GREEN. Commit `feat: Field and EditableList building blocks`.

### Task 2: Identity header and clan picker (Core)

**Files:** Create `src/components/screens/identity-card.tsx`; Modify `core-screen.tsx`; tests.

**Interfaces:** Fields bound to `name`, `concept`, `sire`, `generation`, `predatorType.name`, `sect`, `city`, `chronicle`, `player`, `bloodPotency` (Pips 0–10 via `max={10}`), `humanity` (Pips 0–10) and `ephemeral.humanityStains`; clan `<select>` with the 16 `CLAN_ACCENTS` keys plus "None", writing `clan` and `theme` (`clan-<key>` / null). `bane` and `compulsion` `Field` textareas.

- [ ] Tests: picking Ventrue sets `doc.clan === "ventrue"` and `<html data-clan="ventrue">`; picking None removes the attribute (Review Focus 4); Play mode shows text only; e2e layout invariants on Core. Commit `feat: identity card and clan picker`.

### Task 3: Advantages on Core

**Files:** Create `src/components/screens/advantages-card.tsx`; tests.

**Interfaces:** `EditableList` for `merits` and `flaws` (`name`, `level` Pips 0–5, `summary`, `description`), `convictions` (string rows), `touchstones` (`name`, `conviction`, `description`), plus `skillSpecialties` editor inside the Skills card (rows `{ skill: <SKILL_IDS select>, name }`), `ambition`, `desire`.

- [ ] Tests: a flaw with level 2 and a description survives unrelated edits; adding a specialty for Persuasion shows it beside the skill; e2e invariants. Commit `feat: advantages, specialties, ambition and desire`.

### Task 4: Powers screen

**Files:** Create `src/components/screens/powers-screen.tsx`; tests; shell renders it for `powers`.

**Interfaces:** One card per discipline ID found in `disciplineLevels` or in `disciplines[].discipline`; heading `powers.groupHeadings[id] ?? labelFor`; rating `Pips` bound to `disciplineLevels[id]`; `EditableList` of powers filtered by discipline (`name`, `level`, `dicePool`, `rouseChecks`, `cost`, `summary`, `description`); "Add discipline" (name → id lowercase); separate cards for `rituals` and `ceremonies` (`requiredTime`, `ingredients` extra fields); `powers.notes` textarea.

- [ ] Tests: Dominate rating 3 with one power shows 3 dots; adding a power under Auspex writes `discipline: "auspex"`; 2,000-char description at 390px no horizontal scroll (Review Focus 1). Commit `feat: Powers screen`.

### Task 5: Story and Advance screens

**Files:** Create `src/components/screens/story-screen.tsx`, `advance-screen.tsx`; tests; shell wiring.

**Interfaces:** Story — `story.history`, `appearance`, `haven`, `tenets`, `coterie` textareas; `EditableList` `story.relationships` (`name`, `role`, `note`). Advance — `advance.xpTotal`, `xpSpent` numbers; available shown from `xpAvailable(doc)` (read-only); `EditableList` `xpLog` (`date`, `bought`, `cost`) and `feeding` (`night`, `prey`, `hunger` 0–5); `planned`, `inventory`, `resonance`, `notes` textareas.

- [ ] Tests: 200 relationships render and scroll vertically only (Review Focus 1); spent > total shows the data layer's error and available stays ≥ 0 (Review Focus 5); e2e invariants on both screens. Commit `feat: Story and Advance screens`.

### Task 6: Combat screen and Extra data

**Files:** Create `src/components/screens/combat-screen.tsx`, `src/components/screens/extra-data.tsx`, `src/lib/progeny/unknown-fields.ts`; tests.

**Interfaces:** Combat — the same `TrackerBoxes`/`HungerDrops` bound through `withHealthTrack`/`withWillpowerTrack` (one source with Core), `combat.pools.{close,ranged,defense,alert}` text fields, `combat.reference`, `combat.notes`, and a "Roll" button per pool opening the roll panel with pool 0 (user sets it). `unknownFields(doc): { path: string; value: unknown }[]` lists keys not in the generated schema; `ExtraData` shows them read-only in a collapsed `<details>` labelled "Extra data", present on Advance.

- [ ] Tests: damage marked on Combat shows on Core; a document with `"customField": {"a": 1}` lists `customField` in Extra data and still downloads it unchanged; e2e invariants. Commit `feat: Combat screen and Extra data panel`.

---

**Done when:** every top-level key of the generated `ProgenyDocument` is either bound on a screen or listed in Extra data (a unit test walks the schema's properties to prove it); all suites pass on four projects; visual baselines added for each new screen on `desktop` and `phone`; ROADMAP WP8 ticked.
