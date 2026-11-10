# KindredKeeper: character document design

**Date:** 2026-11-05
**Status:** draft for review. Nothing here is built yet.
**Companion:** [docs/CONCEPT.md](../../CONCEPT.md) explains the purpose in plain language.

## 1. Purpose and decisions

KindredKeeper manages one character file: upload a character JSON, view and play it as a V5 sheet, edit it, and download a JSON that says exactly what the sheet shows. File in, same file out, nothing lost, nothing uploaded.

Decisions made during brainstorming:

| Decision | Choice |
| --- | --- |
| Architecture | The 1.0.2 JSON document is the saved character. The browser reads and writes it directly. |
| Save location | The browser. Download writes a file; it does not overwrite the uploaded one. |
| Progeny compatibility | Our own format. Native Progeny files are import-only. |
| Rollout | Straight to the browser change, in stages (section 7). |

Non-goals: accounts, cloud sync, multiple users, a server, Python running in the browser, changing the visual design, supporting every Progeny feature.

## 2. Problems this fixes

From reading the current code (not yet reproduced in a browser):

- Export never writes hunger, damage boxes, sect, city, sheet number, edits on Story, Advance or Combat, or the free-text flaws, bane, compulsion, convictions and touchstones. It resets flaw levels to 1 and drops merit descriptions (`logic.ts`, `exportProgeny`).
- Discipline dots equal the number of powers (`Math.min(5, arr.length)`), not the stored rating.
- Attribute labels are editable, but vitals and export find attributes by label, so renaming Stamina breaks Health and export.
- Three shapes of one character (browser `Sheet`, Progeny file, backend `progeny_1.0.1`) joined by a lossy hand-written adapter, a raw Progeny copy stored beside the sheet, and an `imported` flag that splits the layout.
- Interface copy exists in both the backend and the components. Clan bane text is stored in frontend code. Predator type is stored twice.
- There are no frontend tests, and CI targets `master` while the repo is on `main` with no remote.

## 3. Character data in the browser

- Each character is one `progeny_1.0.2` document, saved under its existing key. The document is the only saved character state.
- **Migration.** Records in today's `Sheet` format convert to 1.0.2 on first load. The old record is kept beside the new one until removed. Older backup files convert through the same path on restore.
- **Outside the document:** character list, open character, lock mode, dice style, intro flag, roll log, open tab.
- **Interface copy** lives in one app-level file. A character file holds only per-sheet copy overrides.

## 4. Layers

1. **Contract (Python, `backend/`).** Authority for the 1.0.2 schema, migrations from 1.0.0, 1.0.1 and native v11, defaults and derived-value rules. Emits a JSON Schema and fixture files (valid, sparse, old-version, invalid) with expected normalized results.
2. **Shared types and rules (TypeScript).** Types generated from the JSON Schema, plus a small normalizer for import. Python and TypeScript tests both run the same fixtures, so disagreement fails a test.
3. **Data layer.** One module that reads fields by path, updates them, and computes derived values: Health, Willpower, discipline dots, XP available.
4. **Components.** The five tabs and the chrome call only the data layer.

Python does not run in the browser.

### 1.0.2 schema changes from 1.0.1

- Add an optional group heading for powers so custom headings survive.
- Move default interface copy out of character files; keep `text` for per-sheet overrides only.
- One rule for predator type: `predatorType.name` is the only source.
- 1.0.2 becomes the current version, set in the one version file described below. 1.0.0, 1.0.1 and v11 still import.
- Rules are unchanged: stable IDs for attributes and skills, labels are display text, lists have no fixed length, ratings must be in-range integers, unknown fields are preserved.

### Versioning: one place, one live version

The current version is defined in exactly one file, `schema/version.json` at the repo root, for example `{ "current": "progeny_1.0.2" }`. Nothing else spells a version string.

- **Python** reads that file for the schema's `version` field, the emitted JSON Schema, the CLI messages and the template command.
- **TypeScript** imports the same file. The generated types, the normalizer, the data layer, the export filename header and the Extra data panel all take the version from it.
- **Fixtures and docs** are generated from or checked against it. Fixture files declare their input version explicitly; their expected output always carries the current one.
- **Only the current version is live.** The app saves, displays and exports only the current version. Any older document, whether an uploaded file, a stored record or an old backup, is migrated to the current version at the moment it enters the app and is never kept in its old form. The one exception is the retained pre-migration record from section 3, which is a recovery copy and is never read as live data.
- **Migrations form a chain.** Each older version has one step to the next (`1.0.0 → 1.0.1 → 1.0.2`), in one registry. Native Progeny v11 enters the chain at its own first step. A document of any known older version runs through every remaining step.
- **Bumping the version** is one change set: edit `schema/version.json`, add one migration step from the previous version, add fixtures for the new version, and update the schema. No other file should need an edit.
- **Guard tests.** A test searches the Python and TypeScript sources for hard-coded `progeny_` version strings outside `schema/version.json`, the migration registry and fixtures, and fails if it finds one. A second test checks that Python and TypeScript report the same current version. An unknown or future version is rejected with a clear message rather than guessed at.

## 5. Import and export

- **Import** is one path: read text (leading byte-order mark accepted), parse, migrate, apply defaults, validate. Warnings, such as a missing clan, are shown and stay reachable from the menu. An invalid file is rejected with the field and reason, and the current character is untouched.
- **Where it goes.** Import creates a new character by default. "Replace this character" keeps a recoverable copy first.
- **Unknown fields** are kept in the document and written back unchanged.
- **Export** writes the stored document with the version string, as pretty-printed UTF-8. The filename comes from the character name. There is no separate export model.
- **Round trip.** Import, export, import again yields the same character, tested over every fixture and the nine sample files.
- **Backup all** writes one file holding every character as a 1.0.2 document. Older backups still restore.

## 6. Sheet UI

- One layout. The `imported` view is removed. A sparse character shows empty fields.
- Lists (advantages, flaws, convictions, touchstones, relationships, XP log, feeding, powers) get add and remove controls. Fixed row counts become starting layouts.
- New places for ceremonies, merit and power descriptions, humanity stains and concept. Fields without a place appear in a collapsed "Extra data" panel.
- Rule fixes: discipline dots from stored rating; attribute labels are display text only; flaw levels and descriptions survive; hunger and damage are saved; predator type exists once.
- The look is unchanged: CSS, themes, clan seals and dice styles stay as they are. Any visual difference is a bug.

## 7. Staged rollout

The site works at the end of every stage.

1. **Safety net.** Add a frontend test runner and tests of current behavior (dice, vitals, import and export), a browser check of the five tabs, and the geometry-fingerprint comparison from `docs/research/sanguinesheet/brief.md` as the visual regression test. Point CI at `main`.
2. **Contract.** `schema/version.json`, the migration chain, the Python 1.0.2 schema, generated types, fixtures and the versioning guard tests. Browser untouched.
3. **Data layer and migration.** TypeScript normalizer, data layer, save migration with the old record kept.
4. **Tabs one at a time:** Core, Powers, Story, Advance, Combat. Each must pass the regression check before the next starts.
5. **Retire the old model:** `Sheet`, the raw Progeny copy, `imported` branching, legacy fields.
6. **Cleanup and guide.** Remove template leftovers, move credits and links into one config file, write the newcomer guide from the finished code.

## 8. Testing

- Python and TypeScript tests run the shared fixtures.
- Round-trip test covers every fixture and the nine sample files.
- `npm run check` and the backend tests pass at every stage.
- Next.js 16 has breaking changes. Read `node_modules/next/dist/docs/` before touching code, as `AGENTS.md` requires.
- The sample files contain character data. Use anonymized copies as fixtures; keep the originals out of any public repo.

## 9. Attribution track (separate; settled before stage 6)

Facts found in the repo:

- The code is an MIT derivative of JCodesMore's `ai-website-cloner-template` (`LICENSE`, `package.json`). MIT requires keeping that copyright line; a new line for you can be added.
- `.github/FUNDING.yml` points the Sponsor button at JCodesMore.
- The original sanguinesheet.app creator's (cdarkmoon) Ko-fi and email are in `data.ts` (`FEEDBACK_URL`, `KOFI_URL`, `ABOUT_TEXT`) and the "Support on Ko-fi" menu item in `chrome.tsx`. The design, CSS, icons and copy come from that site.
- The Paradox/Dark Pack notice and the Progeny credit to Odin Matthias stay.

Plan: gather every credit and link into one config file with the original-creator entries in a clearly marked block that can be commented out. Update `LICENSE`, `package.json` and `FUNDING.yml`. Add your Ko-fi.

**Open items (from you):** whether the original creator has agreed in writing (a short written note stored in the repo is recommended), your Ko-fi handle, and the name for the copyright line.

## 10. Newcomer guide

Written at stage 6 from the finished code: the four layers, where each kind of change goes, how to add a field end to end, how to run tests, and a glossary (document, normalizer, fixture, Play and Edit).
