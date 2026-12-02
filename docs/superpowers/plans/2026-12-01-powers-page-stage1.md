# Powers page, stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Powers page shows a clan card, Disciplines with powers grouped by level and blood magic, with soft
in-clan reminders; while unlocked, tapping a Discipline's pips changes its dots (undoable).

**Architecture:** One new comment-preserving edit, `setDisciplineDots`, in `src/lib/sheet/edit.ts` (reusing
`setPath`), guarded by re-reading the result. One new store action (a build value, recorded as a tap). The Powers
page is rebuilt from the existing `Sheet` data; no format change.

**Tech Stack:** Next 16 static export, React 19 + React Compiler, TypeScript, `yaml`, Vitest + Testing Library,
Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-powers-page-stage1-design.md`

## Global Constraints

- Own-words text only (Dark Pack). Copy fixed by this plan is used verbatim.
- Never rewrite the user's file wholesale; edits splice through `src/lib/sheet/edit.ts`; a value the editor can't
  change surfaces as `editError`, never a silent failure.
- React Compiler: no `ref.current` writes during render, no storage reads during render.
- Test first; `npm run check` and `npm run test:e2e` green before each commit.
- Nothing is refused because of clan. No format change (the Python reader is untouched).
- Work on branch `feat/powers-stage1` from `main`.

## Review Focus

1. A Discipline key spelled differently in the file (`Blood Sorcery:`, `blood-sorcery:`): a dots tap changes that
   entry and never adds a second one. → Task 1 test.
2. A long-form Discipline with no `dots:` key (powers only): the tap adds `dots:` inside it, keeping the powers. → Task 1.
3. A comment on the Discipline's line (`auspex: 1  # from my sire`) or a flow map (`{ dots: 1, powers: [x] }`)
   survives the edit byte for byte apart from the number. → Task 1.
4. A Discipline written in a shape the editor can't change (a list, `auspex: [1]`): the tap changes nothing and
   `editError` explains. → Task 1 (throws) and Task 2 (store surfaces it).
5. Locked: the pips are disabled and the action does nothing even if called. → Task 2 and Task 3.

---

### Task 1: `setDisciplineDots` in the editor

**Files:**
- Modify: `src/lib/sheet/edit.ts`
- Test: `tests/unit/sheet/edit.test.ts`

**Interfaces:**
- Produces: `export function setDisciplineDots(text: string, key: string, dots: number): string` — `key` is any
  spelling; matched with `canonicalKey`. Throws `Error` (message containing `holds a section, not a value` or
  `can't be edited`) when the shape isn't supported, the file doesn't open, the Discipline isn't in the file, or the
  re-read check fails.

- [ ] **Step 1: Write the failing tests** (`describe("setDisciplineDots")`, each builds a small text with `name`,
  `clan: Tremere` and a `disciplines:` section):
  - short form: `auspex: 1` → `setDisciplineDots(t, "auspex", 3)` → text contains `auspex: 3`; `readSheet` gives dots 3.
  - comment kept: `auspex: 1  # from my sire` → result line is exactly `  auspex: 3  # from my sire`.
  - long form block: `presence:\n    dots: 2\n    powers:\n      - Awe` → dots 4; the `- Awe` line unchanged.
  - flow map: `obfuscate: { dots: 1, powers: [Cloak of Shadows] }` → `obfuscate: { dots: 2, powers: [Cloak of Shadows] }`.
  - long form without dots: `fortitude:\n    powers: [Resilience]` → readSheet dots 2 and powers still `["Resilience"]`.
  - other spelling: `Blood Sorcery: 1` → `setDisciplineDots(t, "blood_sorcery", 2)` → `Blood Sorcery: 2`, and
    `readSheet(...).sheet.disciplines` has length 1.
  - zero allowed: `auspex: 1` → 0 → `auspex: 0`, Discipline still listed.
  - only that value changes: every other line of the input is identical in the output (compare line arrays minus the edited line).
  - refused shape: `auspex: [1]` → `expect(() => setDisciplineDots(t, "auspex", 2)).toThrow()`.
  - missing Discipline: `celerity` not in file → throws.

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/edit.test.ts -t setDisciplineDots` — Expected: FAIL (`setDisciplineDots` is not a function).

- [ ] **Step 3: Implement** in `edit.ts`: find the Discipline pair under `disciplines` by `canonicalKey`; a map value
  → `setPath(s, ["disciplines", <file's key>, "dots"], String(dots))`; a scalar → `setPath(s, ["disciplines", <file's key>], ...)`;
  anything else → throw. Use the key's own canonical form so `setPath`'s `find` matches the existing entry. Guard:
  `readSheet` the result; it must open, have the same number of Disciplines, that one at `dots`, and every other
  part of the sheet deep-equal to before (compare `JSON.stringify` of the sheet with that Discipline's dots set to the
  new value); otherwise throw `Error("disciplines.<key> can't be edited safely")`. Clamp is the caller's job.

- [ ] **Step 4: Run** the same command — Expected: PASS; then `npx vitest run tests/unit/sheet` — all pass.

- [ ] **Step 5: Commit** `feat: setDisciplineDots edits a Discipline's dots in place`.

### Task 2: the store action and a shared dots control

**Files:**
- Modify: `src/lib/character/use-active-sheet.ts`, `src/components/neon/page-parts.tsx`, `src/components/neon/pages/core-page.tsx`
- Test: `tests/unit/character/use-active-sheet.test.ts`

**Interfaces:**
- Consumes: `setDisciplineDots` (Task 1).
- Produces: `SheetActions.setDisciplineDots(key: string, dots: number): void` — clamps 0–5, a build value (ignored
  while locked), tap label `"<Discipline label> <dots>"` (e.g. `"Presence 3"`); a throw becomes `editError`.
  `export function Dots(props: { name: string; value: number; disabled: boolean; onChange(v: number): void })` moved
  unchanged from `core-page.tsx` to `page-parts.tsx` (Core imports it).

- [ ] **Step 1: Failing tests** (`describe("setDisciplineDots in the store")`, Marguerite):
  - `setDisciplineDots("presence", 3)` → `sheet.disciplines` Presence dots 3; `taps.at(-1).label === "Presence 3"`.
  - clamps: `setDisciplineDots("auspex", 9)` → 5.
  - locked (`setLocked(true)` before render) → dots unchanged, `taps` empty.
  - refused shape (seed a copy with `auspex: [1]`) → text unchanged, `editError` matches `/Can't change/`.

- [ ] **Step 2: Run** `npx vitest run tests/unit/character` — Expected: FAIL.

- [ ] **Step 3: Implement** the action via `build(...)` with the label read from the new sheet's Discipline; move `Dots`.

- [ ] **Step 4: Run** `npx vitest run tests/unit/character tests/unit/neon/core-page.test.tsx` — Expected: PASS.

- [ ] **Step 5: Commit** `feat: Discipline dots action, recorded as a tap`.

### Task 3: the Powers page

**Files:**
- Modify: `src/components/neon/pages/powers-page.tsx`, `src/app/neon.css`
- Create: `tests/unit/neon/powers-page.test.tsx` (move the two Powers tests out of `read-only-pages.test.tsx` and update them)

**Interfaces:**
- Consumes: `Dots` and `active.actions.setDisciplineDots` (Task 2); `inClanDisciplines`, `DISCIPLINES` from `@/lib/sheet/names`.
- Produces: nothing new for other tasks.

Fixed copy (`{clan}` = `sheet.clan.label`, `{list}` = in-clan labels joined with ` · `):
- Clan card, title `Clan Disciplines`:
  - known clan: `In clan: {list}.` and `Any other Discipline is allowed: it costs more experience (new level × 7 instead of × 5) and usually needs a teacher.`
  - Caitiff: `Caitiff have no in-clan Disciplines. Any can be learned, at new level × 6 experience.`
  - Thin-blood: `Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller.`
  - unknown clan: `Your clan isn't one the app knows, so it can't say which Disciplines are in clan.`
- Tags: `In clan` / `Out of clan` (none for Caitiff, an unknown clan, or a Discipline name the app doesn't know).
  Thin-blood: Alchemy is `In clan`, any other `Out of clan`.
- Unlocked reminder on an `Out of clan` card: `Not one of {clan}'s Disciplines: allowed, but it costs more experience and usually needs a teacher.`; for thin-bloods: `Thin-bloods usually gain this only through a thin-blood Merit or their Storyteller.`
- Level groups: heading `Level N` for each level that has a power; `Level not given` for powers without a level.
- Open slots (dots > powers): `1 dot without a power named` / `N dots without a power named`.
- Page sub line: locked → existing `EDIT_HINT`; unlocked → `Tap the dots to change a Discipline. Powers and rituals: Export, edit in a text editor, Import.`

- [ ] **Step 1: Failing tests** (Marguerite is Toreador: Auspex, Celerity, Presence in clan; Obfuscate out of clan):
  - clan card region `Clan Disciplines` has `In clan: Auspex · Celerity · Presence.` and the × 7 sentence.
  - Caitiff / thin-blood / unknown clan copies (seed Marguerite with `clan:` replaced) — each exact sentence.
  - region `Presence` has tag `In clan`; `Obfuscate` has `Out of clan`; Caitiff → neither tag anywhere.
  - Presence shows `Level 2` with `Lingering Kiss`, and `Level not given` with `Awe` (written without a level).
  - Auspex (1 dot, no powers) shows `1 dot without a power named`.
  - unlocked: Obfuscate shows the `Not one of Toreador's Disciplines` reminder; locked: it doesn't, and the main region has no buttons.
  - unlocked: clicking `Set Presence to 3` → stored text has Presence dots 3; then typing `undo` in the command line
    → back to 2 and the receipts note says `Undid tap: Presence 3`.
  - locked: `Set Presence to 3` buttons are disabled.
  - blood magic still shows (EXTRAS fixture or a seeded `blood_sorcery` with `rituals: [Ward against Ghouls]` → heading `Rituals` and the name).

- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/powers-page.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** the page: clan card first (before Blood Potency), then Discipline cards; a local
  `clanStatus(d, clan): "in" | "out" | null` per the tag rules above; groups from `d.powers`; `Dots` when unlocked
  in place of `Pips` (Pips when locked). Styles for `.lvl` group headings and `.remind` in `neon.css` within the Neon
  Nocturne look.

- [ ] **Step 4: Run** `npx vitest run tests/unit` — Expected: all pass (update the shell/visual expectations only if
  they assert old Powers copy).

- [ ] **Step 5: Commit** `feat: Powers page shows clan Disciplines, powers by level; dots while unlocked`.

### Task 4: browser test and docs

**Files:**
- Modify: `tests/e2e/neon.spec.ts`, `AGENTS.md`, `docs/ROADMAP.md`, `docs/HANDOFF.md`, `src/components/neon/AGENTS.md`, `docs/superpowers/README.md`, `.gitignore` (add `.superpowers/`)

- [ ] **Step 1: e2e test** `Powers: the clan card, and a dots tap that undo takes back`: import Marguerite, open
  Powers, expect `Clan Disciplines` with `In clan: Auspex · Celerity · Presence.`, click `Set Presence to 3`, expect
  `Presence: 3 of 5`, type `undo`, expect `Presence: 2 of 5`.
- [ ] **Step 2: Run** `npm run test:e2e` — Expected: all pass (visual baselines: regenerate only if the Powers page
  is in them; it isn't today).
- [ ] **Step 3: Docs**: Powers stage 1 under an "Unreleased" Done entry in ROADMAP; the "Editing on Powers" item
  notes stages 2–3; AGENTS overview line; the spec and plan row in `docs/superpowers/README.md`.
- [ ] **Step 4: Run** `npm run check` — Expected: exit 0.
- [ ] **Step 5: Commit** `docs: Powers page stage 1`.
