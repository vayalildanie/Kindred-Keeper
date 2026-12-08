# src/lib/powers: the power list

Reads the bundled power list (`data/powers/powers.yaml`) and answers what a character can take and what it is
missing. Pure TypeScript: no React, no storage.

## Files

| File | What it does |
| --- | --- |
| `data.ts` | Generated: the list's YAML text as a string, bundled for offline use. Never edit; run `npm run gen:powers` after changing `data/powers/powers.yaml` (a test fails when they differ). |
| `list.ts` | `powerList()` (parsed once with `yaml`), `findEntry(name)` (exact name), `ListEntry`, `LIST_FOR` (which list a Discipline keeps its rites in). |
| `qualify.ts` | `missingFor(entry, sheet)` and `missingForSheetItem` (listed names by the list, unlisted by their own `requires:`), `choicesFor` (what a dot can offer), `toChoose` ("1 power to choose"), `shortfalls` (the Lock reminder's list). |
| `prerequisite.ts` | `parseAmalgam("Animalism 1")`, `parsePrerequisite(text)`: all of the comma or "and" parts, each met by any "or" choice; clan names become clan requirements. |

## May import

`src/lib/sheet/` and the `yaml` package. Rules, storage and React don't belong here.

## Rules that bite

- **Names match exactly** (case and apostrophes): "Oblivion's Sight". A name a sheet spells differently is "not in the
  list", never refused.
- **The app never edits the list**, and players never import or export it.
- **Licence:** the list's `effect` and `notes` are the Paradox VTM wiki's text (CC BY-SA 3.0): show them as written,
  with the credit. They are the only third-party wording allowed outside `CREDITS`.
- Entries with `approved: false` (books not approved yet) are never offered.
- Tests: `tests/unit/powers/`.
