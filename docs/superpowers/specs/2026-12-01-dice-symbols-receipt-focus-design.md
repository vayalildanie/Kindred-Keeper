# Dice symbols and receipt focus (design)

Date: 2026-12-01. Status: approved in conversation with the owner.

## Why

- **Dice symbols:** the owner wants rolls to read like real V5 dice, using the official dice symbols from Paradox's
  Dark Pack asset pack, as an option.
- **Receipt focus:** players want to look back at an earlier roll clearly, not just as a one-line summary. Up and
  Down stay with the command line, which already uses them to step back through typed commands.

## Goals

1. A **Settings** card on the More page, above Dark Pack, holding a switch labelled **"Toggle Dice Symbols"**, with
   a hint line under it that changes with the state, like the one under Lock editing. The card is meant to grow.
2. When the switch is on, receipt dice show symbols instead of numbers:
   - **Normal dice** (also Blood Surge dice and dice re-rolled by `willpower` or `reroll`): black body, white symbol.
     1–5 blank, 6–9 `Success` (ankh), 10 `Crit` (ankh with stars).
   - **Hunger dice:** off-white body, red symbol. 1 `BestialFail` (skull), 2–5 blank, 6–9 `Success` (ankh) in red,
     10 `MessyCrit` (fanged ankh).
   - **Rouse dice:** like normal dice: black body, ankh for 6+, blank for 1–5.
   - The **dice preview** keeps its "?" faces, but on the black and off-white bodies.
3. **Receipt focus:** the receipts column shows every entry as a one-line mini receipt, except **at most one**
   focused entry, which shows in full in its place in the list.
   - Tapping a mini receipt focuses it (and unfocuses the previous one).
   - Tapping the focused receipt's heading dismisses it, so no receipt is in focus.
   - Any new command's receipt becomes the focus.
   - Up and Down stay with the command line.

## Non-goals

- No change to the clan art: the current clan symbols and lettering already come from the same pack (confirmed
  by hash). The owner withdrew that request.
- No glow on dice symbols: they keep the pack's own look (white or the pack's red on a solid body).
- No keyboard navigation between receipts beyond normal Tab and Enter on the tappable lines.
- `SkullTeeth` and `Teeth` stay unused.

## Constraints

- **Art licence:** the dice symbols are Paradox's, used under the Dark Pack. Their SVGs live in their own folder
  (`public/dice-art/`) with a README saying they are not MIT. Add them to `docs/DARK-PACK-LEGAL-NOTES.md`'s replace
  list.
- **Source files:** the pack zip is already in the project at `assets/dark-pack/wod-pack/WoD-Logos-and-Symbols.zip`
  (git-ignored, byte-identical to the copy the owner supplied in `my_site/.../wod-pack`), so nothing needs moving.
  The six dice PNGs are extracted to the git-ignored `assets/dark-pack/dice/`, the same way the clan PNGs sit in
  `assets/dark-pack/clan-logos/`.
- **Offline:** the dice SVGs must be in the service worker's precache list (`scripts/build-sw.mjs`).
- **Public URLs** go through `withBase()`.
- **Willpower picks** use die numbers, so the small number under each normal die stays visible with symbols on.
- **React Compiler:** the setting is read from storage in an effect or initialiser, never during render.
- Test first; `npm run check` and `npm run test:e2e` green; Windows visual baselines updated where the receipts
  column changes.

## Approaches considered

1. **Use the PNGs as plain images.** This is the simplest, but the pack's symbols are black and dull red, and the
   owner wants white symbols on black dice. Recolouring raster images in CSS (filters) is fiddly and blurry when
   scaled. Rejected.
2. **Trace the PNGs into single-colour SVGs and use them as a CSS mask filled with white or red (chosen).** This is
   the same method the clan art already uses (`scripts/trace-clan-art.mjs`, potrace + sharp, both already
   dependencies). It stays sharp at any size and allows any colour.
3. **Redraw the symbols by hand.** This would be original art, but the owner asked for the pack's symbols. Rejected.

For focus: a single `focusedId` held by the shell (state, not storage), set to the newest entry's id whenever a
command runs. This was chosen over per-receipt open flags, because "at most one" is then true by construction.

## Decided details

- **Setting storage:** per device in localStorage (`kk.diceSymbols`: `"on"` | `"off"`, off when unset). It is not
  stored in the character file. It is shaped like `use-receipts-open.ts`.
- **Colours:** symbol red is sampled from the pack's `MessyCrit.png`. Off-white is about `#ece6da`. The black body is
  about `#0a0a0c` with a thin grey edge so it shows on the dark UI.
- **Kept marks:** the Blood Surge dashed outline stays. With symbols on, the corner "★"/"!" badges are dropped,
  because the symbol already says it.
- **Accessibility:** each receipt's dice label (`aria-label`) still gives the numbers. Mini receipts become buttons
  with `aria-expanded`. The focused receipt's heading is a button that dismisses it.
- **Folded column and phones:** unchanged. The folded column still shows the newest entry's mini line.
- **List length:** the newest 10 entries, as today (1 latest + 9 earlier). The "Earlier" heading goes, since
  the list is now one list.

## Left to the builder

- The exact trace settings for the four symbols, and the symbol size inside a 34 px die.
- Hint wording under the switch (own words, in the style of the Lock editing hint).
