# KindredKeeper Foundation (Week 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fresh `kindredkeeper/` Next.js app with the Nocturne look, where the Core and Roll screens work on desktop and phone, every piece built test-first.

**Architecture:** Pure rules logic in `src/lib/rules/` (no React, injected randomness). Presentational components in `src/components/sheet/` are driven only by props and tested with Testing Library. Screens in `src/components/screens/` compose them over an in-memory character; persistence arrives in WP7. Playwright checks layout invariants on three viewports against a production build.

**Tech Stack:** Next.js 16.4.6, React 19.2.4, TypeScript strict, Tailwind CSS v4, shadcn/ui (Base UI), Lucide, `next/font/google`, Vitest + @testing-library/react + jsdom, @playwright/test, Python 3 + uv (backend).

**Spec:** `sanguinesheet.app/docs/ROADMAP.md` (Decisions + Test-driven UI method); look: canvas https://claude.ai/artifact/NY6425tVCmGYmZ54ahcNQ5 (option A · Nocturne).

## Global Constraints

- App root: `C:\Users\danie\Documents\Python Sandbox\my_site\kindredkeeper` — its own `git init`, branch `main`, no remote until WP10.
- Node ≥ 24; `next` `16.4.6`, `react`/`react-dom` `19.2.4` exact; other packages at current versions, locked in `package-lock.json`.
- Read `node_modules/next/dist/docs/` (App Router, `testing/vitest.md`, `testing/playwright.md`, fonts) before writing Next code.
- TypeScript strict, no `any`; named exports; 2-space indent.
- Nothing copied from `sanguinesheet.app/public/`, `sanguine.css`, or its components. Logic is re-implemented from its tests' behaviour.
- `LICENSE`: MIT with `Copyright (c) 2025 JCodesMore` then `Copyright (c) 2026 Daniel Vayalil`.
- Owner details only in `src/config/site.ts` (copy the file from `sanguinesheet.app/src/config/site.ts`, drop the cdarkmoon Ko-fi/e-mail if present, keep credits).
- Theme tokens: background `#0b0c10`, surface `#121318`, raised `#15161c`, border `#23252d`, foreground `#e7e3dc`, muted text `#9aa0aa`, empty pip `#2a2c35`, default accent `#c81e3a`.
- Breakpoint: navigation switches at `768px` (Tailwind `md`).
- Tap targets: buttons/links ≥ 44×44 px below 768px; pip hit areas ≥ 24×24 px everywhere.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Pool smaller than Hunger** (pool 2, Hunger 4) → exactly 2 dice, both Hunger; no crash. Test: Task 3.
2. **Tapping the current top pip** clears one dot (3 → 2); tapping pip 1 at value 1 goes to 0. Test: Task 3, Task 5.
3. **Long names on phones** ("Persuasion" + specialty "Seduction, Fast Talk") must wrap, never push the page sideways. Test: Task 8 (`/lab` long-label fixture).
4. **Play mode** makes pips and boxes inert but Roll still works. Test: Task 5, Task 8.
5. **WebKit (iPhone)** renders the bottom bar above the home indicator (`env(safe-area-inset-bottom)` padding). Test: Task 8 on `phone-webkit`.

---

### Task 1: Scaffold with unit-test harness and provenance guard

**Files:**
- Create: `kindredkeeper/` via `npx create-next-app@16.4.6 kindredkeeper --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm`
- Create: `vitest.config.mts`, `vitest.setup.ts`, `LICENSE`, `src/config/site.ts`, `tests/unit/provenance.test.ts`
- Modify: `package.json` scripts

**Interfaces:**
- Produces: scripts `test` = `vitest run`, `typecheck` = `tsc --noEmit`, `check` = `npm run lint && npm run typecheck && npm test && npm run build`; Vitest environment `jsdom`, globals off, setup imports `@testing-library/jest-dom/vitest`; path alias `@/` works in tests.

- [ ] **Step 1:** Scaffold, `git init -b main`, pin `next`/`react`/`react-dom` exactly, `npx shadcn@latest init` (dark base, CSS variables), install `vitest @vitejs/plugin-react vite-tsconfig-paths jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Copy `sanguinesheet.app/docs/ROADMAP.md`, this plan, and `docs/superpowers/specs/2026-11-05-kindredkeeper-document-design.md` into `kindredkeeper/docs/` at the same relative paths, so the new repo carries its own plans.
- [ ] **Step 2: Write failing `tests/unit/provenance.test.ts`:** walks `src/` and `public/`; `test("no file references the reference app")` asserts no file contains `sanguinesheet`, `cdarkmoon`, `servheim` or `ko-fi.com/cdarkmoon`, except `src/config/site.ts`; `test("license keeps both copyright lines")` asserts `LICENSE` contains both lines from Global Constraints in that order.
- [ ] **Step 3: Run** `npm test` — expected: FAIL on the license test (LICENSE missing).
- [ ] **Step 4:** Add `LICENSE` and `src/config/site.ts`.
- [ ] **Step 5: Run** `npm run check` — expected: all pass.
- [ ] **Step 6: Commit** `chore: scaffold KindredKeeper with unit-test harness`.

### Task 2: Playwright on three viewports and the `/lab` route

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/helpers/layout.ts`, `tests/e2e/shell.spec.ts`, `src/app/lab/page.tsx`

**Interfaces:**
- Produces: projects `desktop` (Desktop Chrome, 1280×800), `phone` (Pixel 7), `phone-webkit` (iPhone 14); `webServer: { command: "npm run build && npm run start -- -p 3123", url: "http://localhost:3123", reuseExistingServer: !process.env.CI, env: { KK_LAB: "1" } }`.
- Produces helpers in `tests/e2e/helpers/layout.ts`:
  - `expectNoHorizontalScroll(page: Page): Promise<void>`
  - `expectTapTargets(page: Page, selector: string, min: number): Promise<void>` — every visible match has width and height ≥ `min`; failure message lists offending accessible names.
  - `isPhone(testInfo: TestInfo): boolean` — project name starts with `phone`.
- Produces: `/lab` renders only when `process.env.KK_LAB === "1"`, else `notFound()`; `<meta name="robots" content="noindex">`.
- Script `test:e2e` = `playwright test`.

- [ ] **Step 1: Write failing `tests/e2e/shell.spec.ts`:** `"home has no horizontal scroll"` (goto `/`, `expectNoHorizontalScroll`); `"lab renders"` (goto `/lab`, heading "Component lab" visible).
- [ ] **Step 2: Run** `npx playwright install chromium webkit && npm run test:e2e` — expected: `lab renders` FAILS ×3 projects (404).
- [ ] **Step 3:** Implement the lab page (heading "Component lab", sections added by later tasks).
- [ ] **Step 4: Run** `npm run test:e2e` — expected: 6 passed.
- [ ] **Step 5:** Add `.github/workflows/ci.yml` on `main`: job `web` (`npm ci`, `npm run check`, `npx playwright install --with-deps chromium webkit`, `npm run test:e2e`, upload `playwright-report/` on failure). Verify YAML parses: `python -c "import yaml;yaml.safe_load(open('.github/workflows/ci.yml'))"`.
- [ ] **Step 6: Commit** `test: add Playwright desktop and phone projects with layout helpers`.

### Task 3: Rules logic — dice, ratings, vitals

**Files:**
- Create: `src/lib/rules/dice.ts`, `src/lib/rules/ratings.ts`, `src/lib/rules/vitals.ts`
- Test: `tests/unit/rules/dice.test.ts`, `ratings.test.ts`, `vitals.test.ts`

**Interfaces:**
- Produces (`dice.ts`):
  - `type Rng = () => number` (returns 1–10); `rollD10: Rng` (crypto, rejection sampling).
  - `interface Die { value: number; hunger: boolean }`, `interface Roll { dice: Die[]; difficulty: number; rerolled: boolean }`
  - `newRoll(pool: number, hunger: number, difficulty: number, rng?: Rng): Roll` — Hunger clamped to pool; dice sorted regular-first, then value descending.
  - `rerollWillpower(roll: Roll, rng?: Rng): { roll: Roll; count: number }` — lowest ≤3 regular dice, once.
  - `type Outcome = "critical" | "messy-critical" | "success" | "failure" | "bestial-failure" | "hunger-one" | null`
  - `summarizeRoll(roll: Roll): { successes: number; outcome: Outcome; label: string; canReroll: boolean }` — successes = count ≥6 + 2 per pair of 10s. Labels: with difficulty > 0: "Critical Win", "Messy Critical", "Success", "Bestial Failure", "Failure"; without: "Critical", "Messy Critical", "Bestial Failure" (total 0 and a Hunger 1), "Hunger 1 rolled", else "".
- Produces (`ratings.ts`): `clickRating(current: number, index: number): number`; `type Box = "" | "superficial" | "aggravated"`; `cycleBox(b: Box): Box` ("" → superficial → aggravated → "").
- Produces (`vitals.ts`): `healthMax(stamina: number): number` (= stamina + 3); `willpowerMax(composure: number, resolve: number): number`; `resizeTrack(track: Box[], length: number): Box[]` (keeps existing marks, pads with "", truncates from the end).

- [ ] **Step 1: Write failing tests** using a scripted rng `seq(...values)`:
  - `newRoll(5, 2, 0, seq(3,7,10,1,6))` → 3 regular + 2 hunger, regular sorted `[10,7,3]`, hunger `[6,1]`.
  - `newRoll(2, 4, 0, …)` → 2 dice, both hunger (Review Focus 1).
  - Two regular 10s + one 6, difficulty 3 → successes 5, outcome `critical`, label "Critical Win".
  - One regular 10 + one hunger 10, difficulty 2 → `messy-critical`.
  - Successes 1, a hunger 1, difficulty 3 → `bestial-failure`.
  - Difficulty 0, no successes, hunger 1 → label "Bestial Failure"; with 1 success → "Hunger 1 rolled".
  - `rerollWillpower` touches only the 3 lowest regular dice, sets `rerolled`, and `summarizeRoll(...).canReroll` is then false; all-hunger roll → `canReroll` false.
  - `clickRating(3, 2) === 2`, `clickRating(3, 4) === 5`, `clickRating(1, 0) === 0` (Review Focus 2).
  - `cycleBox` full cycle; `healthMax(2) === 5`; `willpowerMax(3, 2) === 5`; `resizeTrack(["a","s"] as Box[]…)` keeps marks when growing and truncates when shrinking.
- [ ] **Step 2: Run** `npm test` — expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the three modules to the signatures above.
- [ ] **Step 4: Run** `npm test` — expected: pass.
- [ ] **Step 5: Commit** `feat: dice, rating and vitals rules with injected randomness`.

### Task 4: Python backend carried over

**Files:**
- Create: `backend/` — copy `sanguinesheet.app/backend/` except `.venv`, `__pycache__`, `.coverage`, `.pytest_cache`.
- Modify: `.gitignore` (Python artefacts), CI job `backend` (`astral-sh/setup-uv`, `uv sync --locked`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`).

- [ ] **Step 1:** Copy; read `backend/examples/*.json` and confirm no real player names (only fictional/example data); stop and report if any.
- [ ] **Step 2: Run** `cd backend && uv sync --locked && uv run pytest && uv run ruff check . && uv run ruff format --check .` — expected: 57 passed, ruff clean.
- [ ] **Step 3:** Re-run Task 1's provenance test — expected: pass (the package name `sanguine_progeny` lives under `backend/`, outside the guarded folders; renaming it is WP6's call).
- [ ] **Step 4: Commit** `feat: add Progeny interpreter backend`.

### Task 5: Nocturne theme and the trait components

**Files:**
- Modify: `src/app/globals.css` (Tailwind v4 `@theme` tokens from Global Constraints; `[data-clan]` sets `--accent`), `src/app/layout.tsx` (Cormorant Garamond 500–700 as `--font-display`, Inter as `--font-sans`, `<html class="dark">`)
- Create: `src/lib/clans.ts`, `src/components/sheet/pips.tsx`, `src/components/sheet/tracker-boxes.tsx`, `src/components/sheet/hunger-drops.tsx`
- Test: `tests/unit/clans.test.ts`, `tests/unit/sheet/pips.test.tsx`, `tracker-boxes.test.tsx`, `hunger-drops.test.tsx`

**Interfaces:**
- Consumes: `clickRating`, `cycleBox`, `Box` (Task 3).
- Produces:
  - `CLAN_ACCENTS: Record<ClanKey, string>` with these 16 hex values: brujah `#e2402f`, gangrel `#6fae4a`, malkavian `#8a5cd0`, nosferatu `#8a9a4e`, toreador `#e0518f`, tremere `#c81e3a`, ventrue `#3b74d6`, banu-haqim `#c9a13a`, hecata `#5fae8f`, lasombra `#6c7a9e`, ministry `#b58f2e`, ravnos `#d97b2e`, salubri `#c7a94a`, tzimisce `#9e5a5a`, caitiff `#8a8f98`, thin-blood `#aab2ba`; `contrastRatio(a: string, b: string): number`.
  - `<Pips label: string; value: number; max?: number (5); size?: "md" | "sm"; disabled?: boolean; onChange(next: number): void />` — renders `role="group"` named `"{label} {value} of {max}"`, one `<button>` per pip named `"Set {label} to {n}"`, hit area ≥ 24×24 around a 16×8 (md) / 12×8 (sm) bar; arrow keys move focus.
  - `<TrackerBoxes label: string; boxes: Box[]; disabled?: boolean; onChange(next: Box[]): void />` — one button per box, `aria-label` "{label} box {n}: empty|superficial|aggravated"; superficial = hatched, aggravated = accent fill.
  - `<HungerDrops value: number; disabled?: boolean; onChange(next: number): void />` — 5 drops, uses `clickRating`.
- [ ] **Step 1: Write failing tests:**
  - `clans.test.ts`: 16 keys; every accent vs `#0b0c10` has `contrastRatio ≥ 3` (UI-component contrast).
  - `pips.test.tsx`: group name "Strength 3 of 5"; clicking "Set Strength to 3" at value 3 calls `onChange(2)`; "Set Strength to 5" calls `onChange(5)`; `disabled` → no calls, buttons disabled (Review Focus 4).
  - `tracker-boxes.test.tsx`: clicking box 2 of `["","",""]` emits `["","superficial",""]`; disabled emits nothing.
  - `hunger-drops.test.tsx`: value 2, click drop 2 → `onChange(1)`.
- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3:** Implement tokens, fonts, `clans.ts` and the three components (shadcn `Button` where it fits; Lucide `Droplet` for drops). If any accent fails contrast, lighten it minimally and record the change in the commit message.
- [ ] **Step 4:** Add a lab section per component, including a long-label case `"Persuasion (Seduction, Fast Talk)"`.
- [ ] **Step 5: Run** `npm test && npm run typecheck` — expected: pass.
- [ ] **Step 6: Commit** `feat: Nocturne theme, clan accents and trait components`.

### Task 6: Dice tray and roll panel

**Files:**
- Create: `src/components/dice/dice-tray.tsx`, `src/components/dice/roll-panel.tsx`
- Test: `tests/unit/dice/roll-panel.test.tsx`, `tests/e2e/dice.spec.ts`

**Interfaces:**
- Consumes: `newRoll`, `rerollWillpower`, `summarizeRoll`, `Rng`, `Roll` (Task 3).
- Produces: `<DiceTray roll: Roll | null />` (5-column tile grid; regular hit = light tile, Hunger hit = accent tile, Hunger miss = accent outline, 10 shown as "✦" with `aria-label` "10"); `<RollPanel initialPool: number; hunger: number; traits?: string[]; rng?: Rng; onRolled?(r: Roll): void />` with pool stepper (1–15, buttons "Fewer dice" / "More dice"), Hunger shown from props, difficulty stepper (0–10), "Roll {n} dice" button, "Reroll · 1 Willpower" button (disabled when `!canReroll`), success count and outcome badge with `role="status"`.

- [ ] **Step 1: Write failing unit test:** with `rng = seq(10,10,7,3,5,2,6,1)`, pool 8, Hunger 2, difficulty 3 (regular dice draw first: 10,10,7,3,5,2; Hunger: 6,1) → success count "6", badge "Critical Win", reroll button enabled; after clicking reroll it is disabled.
- [ ] **Step 2: Write failing e2e `dice.spec.ts`** on `/lab#dice`: tap "More dice" then "Roll 9 dice" → 9 dice tiles; `expectTapTargets(page, "#dice button", isPhone ? 44 : 32)`; `expectNoHorizontalScroll`.
- [ ] **Step 3: Run** `npm test` and `npm run test:e2e -- dice` — expected: FAIL.
- [ ] **Step 4:** Implement both components and add the lab section with `id="dice"`.
- [ ] **Step 5: Run** both — expected: pass on all 3 projects.
- [ ] **Step 6: Commit** `feat: dice tray and roll panel`.

### Task 7: In-memory character and the Core screen

**Files:**
- Create: `src/lib/character/blank.ts`, `src/lib/character/use-character.ts`, `src/components/screens/core-screen.tsx`
- Test: `tests/unit/character/use-character.test.ts`, `tests/unit/screens/core-screen.test.tsx`

**Interfaces:**
- Consumes: Task 3 rules; Task 5 components.
- Produces:
  - `interface DraftCharacter { name: string; clan: ClanKey | null; attributes: Record<AttributeName, number>; skills: Record<SkillName, { value: number; specialty: string }>; health: Box[]; willpower: Box[]; hunger: number; humanity: number; locked: boolean }` — a temporary shape replaced by the 1.0.2 document in WP7.
  - `ATTRIBUTES` (Physical: Strength, Dexterity, Stamina; Social: Charisma, Manipulation, Composure; Mental: Intelligence, Wits, Resolve) and the 27 V5 `SKILLS` grouped Physical/Social/Mental.
  - `blankCharacter(): DraftCharacter` — attributes 1, skills 0, Hunger 1, Humanity 7, tracks sized by `healthMax`/`willpowerMax`.
  - `useCharacter(initial?: DraftCharacter)` → `{ character, setAttribute(name, v), setSkill(name, v), setHealth(boxes), setWillpower(boxes), setHunger(v), setLocked(b) }`; changing Stamina/Composure/Resolve resizes tracks with `resizeTrack`.
  - `<CoreScreen />` — Nocturne layout: Attributes card (3 columns ≥ 768px, 1 column below), Skills card with filter input, Condition card (health, willpower, hunger, humanity).

- [ ] **Step 1: Write failing tests:** blank character has health length 4 and willpower 2; `setAttribute("Stamina", 3)` → health length 6 with marks kept; CoreScreen: clicking "Set Strength to 3" updates the group name to "Strength 3 of 5"; typing "pers" in "Filter skills" leaves only Persuasion visible; locked → pips disabled.
- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4: Run** `npm test` — expected: pass.
- [ ] **Step 5: Commit** `feat: in-memory character and Core screen`.

### Task 8: App shell with responsive navigation

**Files:**
- Create: `src/components/shell/app-shell.tsx`, `src/components/shell/top-tabs.tsx`, `src/components/shell/bottom-nav.tsx`, `src/components/screens/roll-screen.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/e2e/navigation.spec.ts`, `tests/e2e/core.spec.ts`

**Interfaces:**
- Consumes: `CoreScreen`, `RollPanel`, `useCharacter`.
- Produces: screen keys `"core" | "powers" | "story" | "advance" | "combat" | "roll"`; desktop header = wordmark, character button, `TopTabs` (Core, Powers, Story, Advance, Combat), accent "Roll" button opening the roll panel in a shadcn `Sheet` (right side); phones = `BottomNav` (Core, Powers, Roll, Story, More) fixed bottom with `padding-bottom: env(safe-area-inset-bottom)`, Roll as a full screen. Not-yet-built screens render "Coming in week 2".
- Edit/Play toggle in the header (desktop) / More menu (phone) sets `locked`.

- [ ] **Step 1: Write failing `navigation.spec.ts`:** desktop → tablist "Sheet sections" visible, bottom nav hidden; phone projects → bottom nav visible, tablist hidden; both → `expectNoHorizontalScroll` and `expectTapTargets(page, "nav a, nav button, header button", isPhone ? 44 : 32)`; `phone-webkit` → bottom nav's bottom edge ≤ viewport height (Review Focus 5).
- [ ] **Step 2: Write failing `core.spec.ts`:** set Strength to 4 by click (desktop) / tap (phones) → group "Strength 4 of 5"; switch to Play → Strength pips disabled while the Roll screen still rolls (Review Focus 4); `/` at 390 px with the long-specialty skill → no horizontal scroll (Review Focus 3).
- [ ] **Step 3: Run** `npm run test:e2e` — expected: FAIL.
- [ ] **Step 4:** Implement shell, nav, Roll screen; wire `page.tsx`.
- [ ] **Step 5: Run** `npm run check && npm run test:e2e` — expected: all pass on 3 projects.
- [ ] **Step 6:** Open `npm run dev` in the browser pane at 1280 px and 390 px; compare with the Nocturne canvas boards; note differences in the commit body. Then sign off visual baselines: add `toHaveScreenshot` for Core and Roll on `desktop` and `phone` only, `npx playwright test --update-snapshots`.
- [ ] **Step 7: Commit** `feat: responsive app shell with Core and Roll screens`.

---

**Week 1 done when:** `npm run check`, `npm run test:e2e` (3 projects) and backend tests pass; `/` shows Nocturne Core and Roll on desktop and phone; ROADMAP WP1–WP5 ticked; the week-2 plans (WP6–WP10) are written from this codebase.
