# src/components/neon: the app's screens

The Neon Nocturne interface: the frame, the command line, the receipts and the five pages. Styles live in
`src/app/neon.css`; clan colours come from `src/lib/clans.ts` through CSS variables set by `data-clan` on `<html>`.

## Files

| File | What it does |
| --- | --- |
| `neon-shell.tsx` | The frame: header with the clan badge (and the "Spending XP · N left" chip while spending; it opens Advance), page rail with the clan logo, the page, the receipts column, and the fixed command chips (four hot play chips `Diff`, `Blood Surge`, `Willpower`, `Rouse`, `QUICK_POOLS`, a `chip-gap` spacer, then lowercase `reroll undo redo clear help`). |
| `command-bar.tsx`, `dice-preview.tsx` | The command line (Enter, history, cursor-aware Tab, 1.07 `(` → `()` auto-pairing, step-over `)`, and live skill auto-expansion on `,` / `)` / space) and the dice toast while typing (numbered dice, Hunger and waiting/inline Blood Surge marks, a Rouse reminder). Unlocked (1.05) the command line gives way to "Unlocked for editing. Lock to roll." and a Lock button. Tapping a trait name on Core adds it inside `(...)` while locked (`addTrait`). |
| `use-roll-log.ts` | Runs commands for the active character, only while locked (a line with `;` runs each part in turn). 1.05: each command saves its receipt, with its `changes`, in the same text as its change; the receipts shown are the file's, plus `help` and refusals shown for the visit only. `undo`, `reroll`, `willpower` and a waiting Blood Surge all read the file; 1.07 adds a per-character in-memory `redo` stack (`redoReceipt`) invalidated on new commands or external taps/edits. `clear` hides the receipts until a reload. |
| `receipt.tsx` | One receipt; normal dice are numbered for `willpower 2 4 6`, and combined inline-Blood-Surge roll receipts show a `.rc-bs` Rouse die strip. Each die carries `data-face` for the dice symbols. |
| `receipt-list.tsx`, `use-receipt-focus.ts` | The receipts list: one receipt in focus (shown in full), the rest one-line buttons. Tapping a line focuses it, tapping the open heading dismisses it, and any new command (or `undo`, `clear`) hands focus to the newest. Shared by the side panel and Core's phone block. |
| `use-dice-symbols.ts` | The Dice Symbols setting (More → Settings), per device (`kk.diceSymbols`). On, `.app` gets `dsym` and the tiles show Dark Pack symbols from `public/dice-art/` (`src/lib/dice-art.ts`). |
| `use-odds.ts` | 1.12: "Calculate the odds" (More → Settings), per device (`kk.odds`, on unless `"off"`). Off, the preview shows no odds. |
| `preview-clear.tsx` | 1.12: the × on "About to roll" that clears the command line. Shown only while a mouse is over the preview; not on touch screens. |
| `use-touch.ts` | 1.12: whether the main pointer is a finger. Notes use it: Enter adds a line on touch screens and finishes elsewhere. |
| `use-receipts-open.ts` | The receipts fold, remembered per device; `SIDE_COLUMN_PX` (760) is the phone/side-column breakpoint. While spending (1.05) it reads as `hidden`: no receipts on any page, the stored fold untouched. |
| `use-rail-open.ts` | 1.10: the left column's fold (`kk.rail`), remembered per device like the receipts fold. Folded, `.app` gets `nfold`: icons only, each name shown on hover and keyboard focus and always there for screen readers. Phones ignore it. |
| `use-file-notes.ts` | 2.0: "Notes on Your File" (More → Settings), per device (`kk.fileNotes`, on unless `"off"`). `FileNotes` in `read-only.tsx` reads it, so Core, Powers and Story agree; More hides an import's notes by it too. |
| `use-include-receipts.ts` | The Include Receipts setting (More → Settings, `kk.includeReceipts`, on unless `"0"`): Export keeps the receipts. |
| `pages/*.tsx` | Core (dots, trackers, Hunger, 1.07 Aliases key, called Command Shortcuts since 1.14), Powers (Common Disciplines, the clan's and the predator type's; lit cards for Disciplines with dots, folding "Not learned yet" rows for the rest, the Locked chip; dots and Blood Potency − / + while unlocked; 1.05 part B: a dot asks for its power, "N to choose" and "Add ritual" buttons, cards from the power list), Story (clan chooser), Advance (the "Spend experience" switch, this session's purchases, the trait-cost table), More (characters, import/export, lock, Settings, Dark Pack, 1.08 eight-box Command Key). |
| `power-picker.tsx`, `power-card.tsx` | 1.05 part B: the dialog a new dot opens (choose its power, then a free ritual, ceremony or formula; while spending an unmet amalgam or prerequisite is disabled, unlocked it is marked), the "which to drop" dialog after a lowered dot, and each sheet entry's card (hover, focus or tap; "not in the list" when the list doesn't have it). Cards show with the class `shut`, never the `hidden` attribute (Tailwind's base layer forces `[hidden]` with `!important`). |
| `use-lock-guard.tsx` | 1.05 part B: the reminder at Lock (header, More) and at the end of a spending session (Advance): lists every power or rite missing its amalgam or prerequisite (`shortfalls` in `src/lib/powers/qualify.ts`), "Keep editing" or "Lock anyway". It never blocks. |
| `specialty-picker.tsx` | 1.13: the dialog a double-click or a hold on a skill opens: the skill's specialties, suggestions (`src/lib/specialties/`), and one typed. 1.14: says how many the skill holds and, while spending, what the next one costs. |
| `convictions-card.tsx`, `advantage-form.tsx` | 1.13: Story's Convictions & Touchstones card, and the form that adds an advantage or flaw (with its price while spending). |
| `advantage-list.tsx`, `advantage-editor.tsx` | 1.14: Story's lists of merits, backgrounds, loresheets and flaws, and the dialog a double-click or a hold on a name opens: dots 1 to 6, and the name in ordinary editing. `OwnDots` (`read-only.tsx`) shows only the dots held; `DotStepper` (`page-parts.tsx`) is − and + around them. 1.14 patch: while locked, a tap on a name puts it in the roll line (`advantageRollName`). |
| `generation-card.tsx` | 1.14: Powers' Generation card, with the Blood Potency range it allows. |
| `fold-card.tsx`, `use-fold.ts` | 1.14: a reference card that folds from its heading, remembered per device (Command Shortcuts, Command Key; Trait costs since the 1.14 patch, `kk.traitCosts`). |
| `use-drafts.ts` | 1.13: half-typed text of those forms, kept by the frame so it survives a lock or another page; forgotten on another character. |
| `use-press.ts` | 1.13: tells a double-click or a hold from a tap, a scroll and a drag. A new press gesture goes through it. |
| `dialog.tsx` | 1.13: `Dialog` (from `power-picker.tsx`) and `ConfirmRemove`. |
| `discipline-symbol.tsx` | A Discipline's Dark Pack symbol (`public/discipline-art/`, `src/lib/discipline-art.ts`) as a mask: lit in the clan colour with a glow, or unlit grey; a plain diamond for a Storyteller's own. |
| `dev-clan-bar.tsx`, `old-format-notice.tsx`, `page-parts.tsx`, `read-only.tsx` | Dev-only clan preview, the notice for characters saved before 1.04 (download each as YAML, then remove, asking first), shared bits. The notice stays until 2.0: saved characters are test data until then (`docs/ROADMAP.md`, Decisions). |

## May import

Anything in `src/lib/`. Pages get the active character from `useActiveSheet()` (`src/lib/character/`) and change it
only through its actions.

## Rules that bite

- **The lock.** The app opens locked (1.05), and an import locks it. Play values (Hunger, damage, Humanity, stains,
  Rouse, Feed) always change and save. Build values (dots, maximums, specialties, convictions, advantages, experience, Blood Potency, clan) change only
  while unlocked; the store's `build()` enforces it too. A new editable value must pick a side. Commands run only
  while locked.
- **Spending.** While "Spend experience" is on, `build()` also rewrites `experience.spent` in the same edit (one tap,
  one undo). A new build editor is charged for free if its change goes through `build()` and `priceChanges` prices it.
- **One undo history, in the file (1.05).** Every change goes through the store, which records it as a receipt
  (`recorded()` in `use-active-sheet.ts`): locked, a `tap`; unlocked, the open `edit` receipt; spending, the open
  `spend` receipt. Commands write their own receipts. `undo` (`undoLast`) stops, naming the value, when something
  changed it since. A new way to edit must go through the store so it is recorded.
- **Spending puts files away.** While spending, Import, Export and Delete on More are off, and Story's clan chooser
  is disabled.
- **React Compiler is on.** Never write `ref.current` during render; never read storage during render.
- **Breakpoint.** Change 760px in `use-receipts-open.ts` and `neon.css` together; a test checks they match.
- **Layout.** Page margin is `--gutter`; the centre is at most `--main-max` (718px, the 1280 look) with equal gaps
  either side; `--railW` and `--logW` set the side columns. The trait columns are 3 or 1 (`.traits` container, `40rem`,
  or `36rem` from 1025px).
- **Control sizes (1.10).** Use the `--h-*` variables on `:root` in `neon.css`, never a fixed height: a mouse or trackpad
  gets the smaller set, touch screens keep the larger one.
- **Diff chip (1.11).** It edits the line (`addDiff`) and never runs it. Dimmed, it uses `aria-disabled`, not `disabled`, so
  pressing it keeps the line focused. Anything that writes the line for the player goes through `writeCommand` in
  `neon-shell.tsx`, which keeps the difficulty's number selected.
- **Willpower chip (1.12).** It writes `willpower` and the suggested dice (`suggestWillpower`), selected, and never runs them. The preview,
  the chip and the command all use `src/lib/rules/willpower.ts`; don't pick dice anywhere else.
- **Clan name (1.11).** `.sig-logo` has no hide rule beside a page rail: it shrinks, before the page buttons do, down to nothing. Only the text
  sign of a clan without a logo hides in short windows.
- Tests: `tests/unit/neon/` (Testing Library, by role and name), browser tests in `tests/e2e/`.
