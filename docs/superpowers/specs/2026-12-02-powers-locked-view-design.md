# Powers page, locked view: every Discipline, neon symbols (design, 2026-12-02)

## Why

The owner wants every character to see every Discipline, so it's clear what exists and what the character has.
Disciplines on the sheet glow in the clan colour and come first. The rest sit dimmed at the bottom, like unlit neon,
and fold away so new players aren't overwhelmed. This stage covers the **locked view**. The unlocked view, picking
powers and the full power list from the books come later.

## Goals

- **Discipline symbols in neon.** Trace the white parts of the 12 Discipline symbols in the Dark Pack zip
  (`Vampire Symbols/Vampire Discipline Symbols/`) into single-colour SVGs, the same way as the clan art. The red fill
  is dropped, so Obfuscate becomes an empty diamond outline. Thaumaturgy's symbol stands for Blood Sorcery.
  - **Lit:** filled with the clan colour and glowing.
  - **Unlit:** a dim, dark tube colour with no glow.
- **Every Discipline shows, for every character** (Caitiff and thin-bloods included): the 12 in the app's list.
- **Lit cards first.** Any Discipline written in the file is lit, even at 0 dots, in file order. Each card shows:
  - the symbol, the name, the dot count (big number plus pips);
  - the powers by level, as today, and the blood magic lists under their Discipline (rituals, ceremonies, formulae,
    method), as today;
  - **top right, like Core's "9 attributes":** dots without a power named, e.g. "1 dot unnamed". Shown only when
    above 0. It replaces the "1 dot without a power named" line.
- **Dimmed rows last.** The Disciplines not in the file are one-line rows (unlit symbol, name, empty pips). They
  are folded, and tapping one unfolds it, like the receipts. For now an unfolded row says only "Not on your sheet."
  The power list goes there in a later stage.
- **The lock shows.** While locked, a "Locked" chip sits in the page head beside "From your file".
- Clan card, Blood Potency card and file notes stay as they are.

## Non-goals (this stage)

- The power list from the books.
- Suggested powers for open dots, and anything that depends on XP.
- Picking or adding powers, and the "Record N XP spent?" offer.
- Rebuilding the `disciplines:` section (option B), and ritual, ceremony and formula levels.
- Redesigning the unlocked view. It gets the same layout, keeps stage 1's tappable dots and "Not one of …" note,
  and is designed next.

## Constraints

- **Own-words text only.** `public/discipline-art/` is under the same Dark Pack terms as `public/clan-art/`, and
  `docs/DARK-PACK-LEGAL-NOTES.md` must list it.
- **Source PNGs live in the git-ignored `assets/dark-pack/`.**
- **No change to the file format or either reader.** The 12 come from `DISCIPLINES` in `src/lib/sheet/names.ts`.
- React Compiler rules. Test first; `npm run check` and `npm run test:e2e` green; the Windows visual baselines
  updated deliberately.

## Approach

One sensible way: reuse the clan-art pipeline (potrace to stencil SVG, filled by CSS) so the symbols match the clan
logos and recolour with any clan.
- Using the PNGs directly can't recolour only the white parts.
- Drawing our own symbols would avoid the Dark Pack terms, but the owner asked for these.

## My calls (correct any)

1. Dimmed rows are ordered with the clan's own Disciplines first, then A to Z. This helps a new player find what
   their clan is good at.
2. Each dimmed row folds on its own. All are folded on every visit, and the state isn't remembered.
3. A Discipline name in the file that isn't one of the 12 (a Storyteller's own) is lit, with a plain diamond
   outline for its symbol.
4. "N dots unnamed" is hidden at 0, rather than showing "2 of 2 named".
5. The "Locked" chip is on Powers only for now. Making the lock visible on every page belongs with the unlocked
   design.
