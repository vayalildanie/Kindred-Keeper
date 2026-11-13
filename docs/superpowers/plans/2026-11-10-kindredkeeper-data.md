# KindredKeeper Data (WP6 + WP7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Characters are `progeny_1.0.2` documents saved in the browser; Progeny files import, download and round-trip losslessly; the Core and Roll screens edit the saved document.

**Architecture:** One version file drives the Python contract (authority: schema, migrations, fixtures) and a TypeScript library (generated types, normalizer, migration chain, data layer). Both pass the same fixtures. A small storage module keeps documents in `localStorage`; a hook exposes the active document to the existing controlled components.

**Tech Stack:** Python ≥3.13, uv, Pydantic 2, pytest, ruff; Next.js 16.4.6, TypeScript strict, Vitest, Playwright, json-schema-to-typescript.

**Spec:** `docs/superpowers/specs/2026-11-05-kindredkeeper-document-design.md` (sections 3–5, 8) and `docs/ROADMAP.md`. This plan re-targets Tasks 4–11 of the old plan at `../sanguinesheet.app/docs/superpowers/plans/2026-11-05-document-foundation.md` (read the referenced task there — it holds the test lists); where they differ, this plan wins. Paths in the old plan map as: `src/lib/progeny/*.test.ts` → `tests/unit/progeny/`, `sanguine_progeny` → `kindred_progeny`; anything about `src/components/sites/sanguinesheet/`, `Sheet`, `from-legacy.ts` or the fingerprint baseline does not apply (Ruling W1).

## Global Constraints

- Repo root `kindredkeeper/`; paths below are relative to it. Branch `main`, no remote.
- The current version string is written only in `schema/version.json` (`{ "current": "progeny_1.0.2" }` from Task 3). Elsewhere a `progeny_X.Y.Z` literal may appear only in `backend/src/kindred_progeny/migrations.py`, `src/lib/progeny/migrate.ts` and `schema/fixtures/`.
- Older documents migrate on entry: `1.0.0 → 1.0.1 → 1.0.2`; native Progeny `11` enters at its own step. Unknown/future versions are rejected with a message listing every supported version.
- Unknown fields are preserved at every modelled level. Ratings are whole numbers in range; strings, booleans and out-of-range values are errors naming the field, never coerced.
- Derived values are rules, not stored: Health = Stamina + 3, Willpower = Composure + Resolve unless `maxHealth`/`willpower` is set (0 counts as set); XP available = total − spent.
- Damage is stored as counts (`ephemeral.superficialDamage`, `aggravatedDamage`, `superficialWillpowerDamage`, `aggravatedWillpowerDamage`); the UI track is `trackFromCounts(capacity, counts)` (aggravated first) — Ruling R12, `src/lib/rules/vitals.ts`.
- Stable IDs: attribute IDs `strength … resolve`, skill IDs are the lowercase name with spaces removed (`animalken`). Labels never drive a calculation.
- Outside the document: character list, active id, lock mode, roll log (`localStorage` keys prefixed `kk.`).
- Fixtures use anonymised copies of `../Progeny/*.json` (name, player, sire, chronicle → `"Fixture <case>"` / `""`); originals never enter the repo.
- Ruling W1: backups from the old local `sanguinesheet.app` are **not** imported — it was never hosted and its characters exist as Progeny files, which import directly. Cost if wrong: re-export from the old app first.
- TypeScript strict, no `any`; tests first; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Empty file, whitespace, `null`, an array, or non-JSON text imported → clear message, current character untouched (Tasks 2, 6, 11).
2. `"3"` or `true` as a rating → error naming `skills.occult`, same in Python and TypeScript (Tasks 4, 6).
3. BOM + CRLF file, 200-row lists → import and round-trip byte-stable (Tasks 4, 11).
4. One corrupt `kk.doc.*` record in storage → app still starts, that character listed as unreadable, others load (Task 9).
5. `localStorage` full or blocked (private mode) → edit still works in memory, a visible "Not saved" warning, no crash (Task 9).

---

### Task 1: Single-source version and package rename (Python)

**Files:** Create `schema/version.json` (`{ "current": "progeny_1.0.1" }` until Task 3), `backend/src/kindred_progeny/version.py`, `backend/tests/test_versioning.py`. Rename package `sanguine_progeny` → `kindred_progeny` (pyproject name `kindred-progeny`, description "Progeny character interpreter for KindredKeeper", CLI script `progeny` unchanged); update imports/tests/README.

**Interfaces:** Produces `CURRENT_VERSION: str`, `read_current_version() -> str` (resolves `schema/version.json` via `Path(__file__).resolve().parents[3]`); `defaults.VERSION` removed.

- [ ] **Step 1:** Rename package (git mv), `uv sync`, `uv run pytest` — expected: 57 pass.
- [ ] **Step 2: Failing tests:** `test_current_version_matches_version_file`; `test_no_hardcoded_version_strings` (regex `progeny_\d+\.\d+\.\d+` over `backend/src` and `src` `.py/.ts/.tsx`; allow-list from Global Constraints); `test_document_version_field_tracks_version_file` (`Character(version=CURRENT_VERSION)` valid, other strings raise, schema `properties.version.const == CURRENT_VERSION`).
- [ ] **Step 3:** Run — FAIL. **Step 4:** Implement. **Step 5:** `uv run pytest && uv run ruff check . && uv run ruff format --check .` — pass.
- [ ] **Step 6: Commit** `refactor: kindred_progeny package reads version from schema/version.json`.

### Task 2: Migration chain (Python)

Exactly old-plan Task 5 (interfaces `UnsupportedVersion`, `STEPS`, `migrate_to_current(raw) -> tuple[dict, list[str]]`; tests `test_non_object_inputs_are_rejected` over `[]`, `None`, `"x"`, `3`; `test_unknown_version_names_supported_versions` over `"progeny_9.9.9"`, `12`, missing; `test_current_version_passes_through_unchanged`; `test_v11_and_100_apply_legacy_rules`; `test_input_is_never_mutated`), module path `kindred_progeny/migrations.py`. Commit `refactor: move legacy rules into a migration chain`.

### Task 3: Bump to 1.0.2

Exactly old-plan Task 6 (1.0.2 changes: `powers.groupHeadings`; `text` overrides only, defaults moved verbatim to `schema/copy.json`; capacities stay `None`, `advance.xpAvailable` validated but omitted, helpers `health_capacity()` / `willpower_capacity()`; `predatorType.name` only source; title `"ProgenyDocument"`; CLI `--force`; step `"progeny_1.0.1"` drops text equal to the frozen 1.0.1 defaults) with the schema written to `schema/progeny.schema.json` via `uv run progeny schema --force -o ../schema/progeny.schema.json`. Tests as listed there plus `test_committed_schema_is_fresh`. Commit `feat: progeny_1.0.2 contract`.

### Task 4: Shared fixtures

Exactly old-plan Task 7, fixture root `schema/fixtures/`, sample sources `../Progeny/` (Alex, Blake, Jay, Marsh, Rain, Sam, Terry, `progeny_McGuffin Jones.json` → `v11-mcguffin`, `progeny_tester.json` → `native-v11`), plus `complete-example` from `backend/examples/`. Step 3 is binding: read every generated `expected.json`/`warnings.json` before accepting. Add a guard test that no fixture contains the original `name`/`player`/`sire`/`chronicle` values (compare against the source files when `../Progeny` exists; skip otherwise). Commit `test: shared fixtures for the 1.0.2 contract`.

### Task 5: TypeScript version, generated types, guard

**Files:** Create `src/lib/progeny/version.ts`, `src/lib/progeny/types.generated.ts` (generated), `tests/unit/progeny/versioning.test.ts`; `package.json` devDependency `json-schema-to-typescript`, script `gen:types`.

**Interfaces:** Produces `CURRENT_VERSION: string` (JSON import of `schema/version.json`), `SUPPORTED_VERSIONS: readonly (string | number)[]` (re-exported from `migrate.ts` in Task 7), `type ProgenyDocument`.

- [ ] Tests as old-plan Task 8 (version equality with schema `const`; hard-coded version guard over `src/` with the allow-list above; generated types fresh). RED → `npm run gen:types` + implement → GREEN (`npm test && npm run typecheck`). Commit `feat: TypeScript version source and generated document types`.

### Task 6: TypeScript normalizer

Exactly old-plan Task 9 (`ProgenyError { path: string }`, `normalizeDocument(raw: unknown): { document: ProgenyDocument; warnings: string[] }`, rules mirrored from `models.py`/`interpreter.py`), files under `src/lib/progeny/`, tests under `tests/unit/progeny/` with a fixture loader `tests/unit/progeny/fixtures.ts` (`node:fs`, reads `schema/fixtures`). Python is the authority: fix TypeScript, never fixtures. Commit `feat: TypeScript normalizer matching the Python contract`.

### Task 7: TypeScript migration chain and `importCharacter`

Exactly old-plan Task 10 (`migrateToCurrent(raw)`, `UnsupportedVersionError extends ProgenyError`, `importCharacter(raw: unknown): { document: ProgenyDocument; warnings: string[] }`), plus `parseCharacterFile(text: string): { document; warnings }` that strips a leading BOM, rejects empty/whitespace text with "File is empty", and wraps `JSON.parse` errors as `ProgenyError("File is not valid JSON")` (Review Focus 1). Every fixture through `importCharacter` equals its expected files. Commit `feat: TypeScript migration chain and import entry point`.

### Task 8: Data layer

**Files:** Create `src/lib/progeny/document.ts`, `src/lib/progeny/labels.ts`, tests `tests/unit/progeny/document.test.ts`, `labels.test.ts`.

**Interfaces (pure, never mutate):**
- `healthCapacity(doc): number`, `willpowerCapacity(doc): number`, `xpAvailable(doc): number`, `disciplineRating(doc, id: string): number`, `getAt(doc, path: string): unknown`, `setAt(doc, path: string, value: unknown): ProgenyDocument` — as old-plan Task 11.
- `healthTrack(doc): Box[]` and `willpowerTrack(doc): Box[]` via `trackFromCounts`; `withHealthTrack(doc, boxes: Box[]): ProgenyDocument` and `withWillpowerTrack(doc, boxes)` via `countsFromTrack`.
- `specialtiesFor(doc, skillId): string[]`; `blankDocument(): ProgenyDocument` (current version, defaults from the schema, Hunger 0).
- `labels.ts`: `ATTRIBUTE_IDS`, `SKILL_IDS` (groups as `src/lib/character/blank.ts` `ATTRIBUTES`/`SKILLS`, IDs per Global Constraints); `labelFor(doc, key: string): string` = `doc.text[key] ?? copy[key] ?? fallback` where `copy` is `schema/copy.json` and fallback is the display name (`"Animal Ken"` for `skills.animalken`).

- [ ] Tests: old-plan Task 11 `document.test.ts` list, plus: `withHealthTrack` then `healthTrack` round-trips `["aggravated","superficial","",""]`; Stamina 3 → `healthTrack` length 6 with counts kept; `labelFor(doc,"skills.animalken")` is "Animal Ken" and honours a `text` override. RED → implement → GREEN. Commit `feat: document data layer`.

### Task 9: Browser storage

**Files:** Create `src/lib/storage/characters.ts`, `tests/unit/storage/characters.test.ts`.

**Interfaces:**
- Keys: `kk.characters` (`{ id: string; name: string }[]`), `kk.doc.<id>` (document JSON), `kk.active`, `kk.locked` (`"1"`/`"0"`), `kk.rolllog.<id>`.
- `listCharacters(): { id: string; name: string; readable: boolean }[]`; `loadDocument(id): ProgenyDocument | null` (runs `importCharacter`; returns `null` on any error); `saveDocument(id, doc): { ok: true } | { ok: false; reason: "quota" | "unavailable" }`; `createCharacter(doc?: ProgenyDocument): string` (new id via `crypto.randomUUID()`); `removeCharacter(id): void`; `getActiveId(): string | null`; `setActiveId(id): void`; `getLocked(): boolean`; `setLocked(b): void`. Every `localStorage` access is wrapped in try/catch.

- [ ] Tests (jsdom): create/save/load round trip; a corrupt `kk.doc.x` → `readable: false`, `loadDocument` → `null`, others load (Review Focus 4); `setItem` throwing `QuotaExceededError` → `{ ok: false, reason: "quota" }`; `localStorage` getter throwing → `unavailable`, no throw (Review Focus 5). RED → implement → GREEN. Commit `feat: browser storage for character documents`.

### Task 10: Screens edit the saved document

**Files:** Create `src/lib/character/use-active-character.ts`; Modify `src/components/screens/core-screen.tsx`, `src/components/shell/app-shell.tsx`, `src/components/screens/roll-screen.tsx`; Delete `src/lib/character/blank.ts`, `use-character.ts` (move `ATTRIBUTES`/`SKILLS` display groups into `labels.ts`); update tests.

**Interfaces:** `useActiveCharacter()` → `{ doc: ProgenyDocument; id: string; locked: boolean; saveState: "saved" | "unsaved"; actions: { setAttribute(id: string, v: number); setSkill(id: string, v: number); setHealth(b: Box[]); setWillpower(b: Box[]); setHunger(v: number); setLocked(b: boolean) } }`. On first load with no characters it creates one from `blankDocument()`. Every action saves synchronously; a failed save sets `saveState: "unsaved"` and the shell shows "Not saved — storage unavailable" (role="status"). `CoreScreen` props become `{ doc, locked, actions }`, reading labels via `labelFor` and values via IDs; specialties from `specialtiesFor`.

- [ ] Tests: unit — existing CoreScreen assertions updated to IDs/labels; hook saves to `kk.doc.<id>` on `setAttribute("strength", 3)`; failed save shows the warning. E2E (all projects) `tests/e2e/persistence.spec.ts`: set Strength to 4, reload, still "Strength 4 of 5"; Play mode persists across reload. RED → implement → GREEN (`npm run check`, `npm run test:e2e`). Commit `feat: Core and Roll edit the saved document`.

### Task 11: Characters menu — new, switch, import, download, backup

**Files:** Create `src/components/shell/characters-sheet.tsx`, `src/lib/progeny/export.ts`, `tests/unit/progeny/export.test.ts`, `tests/unit/shell/characters-sheet.test.tsx`, `tests/e2e/import-export.spec.ts`; Modify `app-shell.tsx` (character-name chip becomes a button "Characters" opening a shadcn Sheet; on phones from More).

**Interfaces:**
- `exportDocument(doc): { filename: string; text: string }` — `JSON.stringify(doc, null, 2) + "\n"`, filename `${slug(doc.name) || "character"}.progeny.json` (slug: lowercase, non-alphanumerics → `-`, trimmed).
- `buildBackup(): { app: "kindredkeeper"; type: "backup"; version: 1; exportedAt: string; characters: ProgenyDocument[] }`; `restoreBackup(raw: unknown): number` (adds characters, each through `importCharacter`; rejects other shapes with a message).
- Sheet contents: list (active marked `aria-current`), "New character", "Import file" (`<input type="file" accept=".json,application/json">`), "Download", "Back up all", "Restore backup", "Delete" (confirm dialog naming the character). Import creates a new character; warnings listed in the sheet; an error shows the path and reason and leaves the active character untouched.

- [ ] Tests: unit — export filename/format; backup round trip; restore rejects `{}`. E2E: import `schema/fixtures/complete-example/input.json` via `setInputFiles` → name shown; download (`page.waitForEvent("download")`) equals `expected.json` + `"\n"` byte for byte; import an `err-rating-string` input → message contains `skills.occult`, previous character still active; import an empty file → "File is empty" (Review Focus 1, 3). RED → implement → GREEN. Commit `feat: characters menu with import, download and backup`.

---

**Done when:** `npm run check`, `npm run test:e2e`, `uv run pytest` pass; every fixture round-trips in both languages; a Progeny file from `../Progeny/` imports, edits, reloads and downloads in the browser on desktop and phone; ROADMAP WP6–WP7 ticked.
