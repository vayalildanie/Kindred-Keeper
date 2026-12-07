# src/components/neon: the app's screens

The Neon Nocturne interface: the frame, the command line, the receipts and the five pages. Styles live in
`src/app/neon.css`; clan colours come from `src/lib/clans.ts` through CSS variables set by `data-clan` on `<html>`.

## Files

| File | What it does |
| --- | --- |
| `neon-shell.tsx` | The frame: header with the clan badge (and the "Spending XP · N left" chip while spending; it opens Advance), page rail with the clan logo, the page, the receipts column, the command chips. |
| `command-bar.tsx`, `dice-preview.tsx` | The command line (Enter, history, Tab) and the dice toast while typing (numbered dice, Hunger and Blood Surge marks, a Rouse reminder). Tapping a trait name on Core adds it to the command line (`addTrait`). |
| `use-roll-log.ts` | Runs commands for the active character and prints receipts (a line with `;` runs each part in turn); keeps a waiting Blood Surge per character. Keeps the last roll with the character it belongs to, so `willpower` only uses a roll the current character made. |
| `undo-stack.ts` | The steps behind `undo` and `reroll` (pure, no React): commands and taps on the sheet (kind `tap`), one history. |
| `receipt.tsx` | One receipt; normal dice are numbered for `willpower 2 5`. Each die carries `data-face` for the dice symbols. |
| `receipt-list.tsx`, `use-receipt-focus.ts` | The receipts list: one receipt in focus (shown in full), the rest one-line buttons. Tapping a line focuses it, tapping the open heading dismisses it, and any new command (or `undo`, `clear`) hands focus to the newest. Shared by the side panel and Core's phone block. |
| `use-dice-symbols.ts` | The Dice Symbols setting (More → Settings), per device (`kk.diceSymbols`). On, `.app` gets `dsym` and the tiles show Dark Pack symbols from `public/dice-art/` (`src/lib/dice-art.ts`). |
| `use-receipts-open.ts` | The receipts fold, remembered per device; `SIDE_COLUMN_PX` (760) is the phone/side-column breakpoint. |
| `pages/*.tsx` | Core (dots, trackers, Hunger), Powers (clan card; lit cards for Disciplines with dots, folding "Not learned yet" rows for the rest, the Locked chip; dots and Blood Potency − / + while unlocked), Story (clan chooser), Advance (the "Spend experience" switch, this session's purchases, the trait-cost table), More (characters, import/export, lock, Settings). |
| `discipline-symbol.tsx` | A Discipline's Dark Pack symbol (`public/discipline-art/`, `src/lib/discipline-art.ts`) as a mask: lit in the clan colour with a glow, or unlit grey; a plain diamond for a Storyteller's own. |
| `dev-clan-bar.tsx`, `old-format-notice.tsx`, `page-parts.tsx`, `read-only.tsx` | Dev-only clan preview, the notice for characters saved before 1.04 (download each as YAML, then remove, asking first), shared bits. The notice stays until 2.0: saved characters are test data until then (`docs/ROADMAP.md`, Decisions). |

## May import

Anything in `src/lib/`. Pages get the active character from `useActiveSheet()` (`src/lib/character/`) and change it
only through its actions.

## Rules that bite

- **The lock.** Play values (Hunger, damage, Humanity, stains, Rouse, Feed) always change and save. Build values
  (dots, maximums, experience, Blood Potency, clan) change only while unlocked; the store's `build()` enforces it too. A new
  editable value must pick a side.
- **Spending.** While "Spend experience" is on, `build()` also rewrites `experience.spent` in the same edit (one tap,
  one undo). A new build editor is charged for free if its change goes through `build()` and `priceChanges` prices it.
- **One undo history.** Taps on the sheet go through the store, which records them (`taps`); the roll log takes
  them in as undo steps before each command. `undo` and `reroll` still stop if the sheet changed any other way (an
  import, another character). A new way to edit must either record itself as a tap or keep that check.
- **React Compiler is on.** Never write `ref.current` during render; never read storage during render.
- **Breakpoint.** Change 760px in `use-receipts-open.ts` and `neon.css` together; a test checks they match.
- Tests: `tests/unit/neon/` (Testing Library, by role and name), browser tests in `tests/e2e/`.
