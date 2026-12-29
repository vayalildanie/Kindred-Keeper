# src/lib/sheet: the character file

Turns a character's YAML text into a typed `Sheet`, and changes single values in that text without disturbing the
rest. Pure TypeScript: no React, no storage, no browser APIs. Everything else in the app builds on this folder.

## Files

| File | What it does |
| --- | --- |
| `read.ts` | `readSheet(text)`: opens the YAML and returns `{ ok, sheet, warnings }` or `{ ok: false, error }` with a line number. Broken YAML, duplicate keys, tabs, a missing name or clan, and (1.04) a `sheet:` version it doesn't read (1.05 opens only `sheet: 1.05`) or a Disciplines section that doesn't list all 12 with `dots:` stop a file opening; everything else is a warning. |
| `read-traits.ts`, `read-disciplines.ts`, `read-advantages.ts`, `read-tracking.ts` | One section each: identity, attributes, skills, specialties; disciplines; merits, backgrounds, loresheets, flaws, convictions; the `tracking:` block. |
| `version.ts`, `data/format.json` | The `sheet:` line (read as text, so 1.10 isn't 1.1): which versions open (`min` to `app`), `isOldFormat` for stored characters. `format.json` also gives `APP_VERSION`. |
| `blank.ts` | `disciplinesSection()` and `blankSheetText()`: a valid text in the current format (the starter character, and tests). |
| `types.ts` | The `Sheet` shape and warning codes. |
| `names.ts` | Canonical trait, discipline and clan names and spellings. |
| `numbers.ts`, `yaml-nodes.ts` | Small helpers for reading dots and walking YAML nodes. |
| `limits.ts` | 1.14: what a character can hold: `bloodPotencyLimits(clan, generation)` (ranges in `data/rules.json`, shared with the Python reader), `specialtyLimit(skill, dots)`, `ADVANTAGE_DOTS_MAX` (6). The readers only add notes; the store and the controls enforce. |
| `edit.ts` | Comment-preserving edits: `setTracked`, `setTrack`, `setTrackMax`, `setTrait`, `setClan`, `setDisciplineDots` (re-reads its result and refuses anything but that one change), `setBloodPotency` (1.04, Powers − / +), `setGeneration` (1.14; null takes the line's value away), `ensureId`, `writeId`, `setNotes` (1.12: keeps every blank line; a readable block where it can, one quoted line where it can't). Each splices the new value into the original text. |
| `disciplines-section.ts` | 1.05 part B: `readLists(text)` (every Discipline's four lists, every field kept) and `rebuildDisciplines(text, edits, levelOf?)`: rewrites the whole `disciplines:` section in one fixed layout whenever a power or rite changes, keeping same-line comments and every field; re-reads its result and refuses anything else. |
| `list-edits.ts` | 1.13: `addSpecialty`, `removeSpecialty`, `addConviction`, `removeConviction`: one entry at a time, in whatever shape the section has, re-reading the result and refusing anything else. `yamlText` (quotes typed text only when YAML needs it), `tidy` and `addMapEntry` are shared with `advantage-edits.ts`. |
| `advantage-edits.ts` | `removeAdvantage`, and since 1.13 `addAdvantage` (merit, background, loresheet or flaw; `from: play` marks one added while spending, `from: thin_blood` a thin-blood's own), and since 1.14 `editAdvantage` (one entry's name or dots in place, keeping its note, origin and comments). |
| `story-changes.ts` | Undo for Story's text and list sections, specialties included since 1.13: a snapshot of the section's own text, or `"absent"`. |
| `match.ts` | Re-import matching by `tracking.id` (new, replace, or ask about a rename). |
| `receipts.ts` | 1.05: the `receipts:` section the app writes. `readReceipts` (a broken receipt is a `bad-receipt` warning, never a refusal), `writeReceipts(text, list)` (replaces only that section, keeps the BOM and line endings; an empty list removes it), `RECEIPT_LIMIT` (30), `closeOpenReceipts`, `withoutReceipts`. A section the app rewrites whole (with `disciplines:` since 1.05 part B); it is the app's, not the user's. |
| `changes.ts` | 1.05: `diffSheets` (what changed, as `path: [before, after]`), `mergeChanges`, `describeChanges` ("Stealth 1 → 2"; lists as "Dominate powers: + Mesmerize"), `diffLists` (1.05 part B: whole Discipline lists, compared regardless of order), and `undoLast(text)` (one rebuild of `disciplines:` for every list path): checks every value in the newest receipt still reads its "after", sets each back, drops the receipt; otherwise names the value that changed since. |

## May import

Only the `yaml` package, other files in this folder and, since 2.0, `src/lib/predators/` (what a predator type offers), which
itself imports only `names.ts`, types and `yaml`. Storage (`src/lib/storage/`), rules and React import *this*
folder, never the other way round.

## Rules that bite

- **Never re-serialise the document.** (Two exceptions: the `receipts:` section, which the app owns and rewrites whole,
  in place; and since 1.05 part B the `disciplines:` section, rebuilt in a fixed layout when a power or rite changes,
  keeping only same-line comments inside it, as the owner chose on 2026-12-07.) Edits splice text, so the user's comments, order and spacing survive byte for
  byte. A value written in a shape the editor can't change throws; callers show that as `editError`.
- **Fixtures are the contract.** `schema/sheet-fixtures/<case>/` holds an input file and the expected output. The
  Python reader in `python/kk_sheet/` reads the same fixtures; change both readers together. Regenerate outputs with
  `npx tsx scripts/sheet-fixtures.ts --write` and review the diff.
- A blank value means "use the default" (an attribute reads as 1, a skill as 0, Hunger as 1).
- **A new edit function** gets an entry in `tests/support/file-edits.ts`: its `want` says how the character reads
  afterwards, and `every-edit.test.ts` compares the whole sheet with that on every sample.
- `schema/sheet-exports/` holds characters as the app exports them after play and editing; the Python reader reads them too.
  Regenerate with `npx tsx scripts/sheet-exports.ts --write` and review the diff.
- Tests: `tests/unit/sheet/`.
