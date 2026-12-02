# Powers page, locked view: every Discipline, neon symbols (design, 2026-12-02; approved 2026-12-03)

## Why

The owner wants every character to see every Discipline, so it's clear what exists and what the character has.
Disciplines the character has learned glow in the clan colour and come first. The rest sit dimmed at the bottom,
like unlit neon, and fold away so new players aren't overwhelmed. This stage covers the **locked view** (and the
one unlocked change that keeps a Discipline reachable). The full unlocked design, picking powers and the power list
from the books come later.

Since 1.04 every character file lists all 12 Disciplines with a `dots:` line (`2026-12-02-format-1.04-design.md`),
so "learned" simply means more than 0 dots.

The owner approved a throwaway mockup of this design (Marguerite, Toreador) on 2026-12-03.

## Goals

- **Discipline symbols in neon.** Trace the white parts of the 12 Discipline symbols in the Dark Pack zip
  (`Vampire Symbols/Vampire Discipline Symbols/`) into single-colour SVGs in `public/discipline-art/<key>.svg`, the
  same way as the clan and dice art. The red fill is dropped, so Obfuscate is an empty diamond outline. Thaumaturgy's
  symbol stands for Blood Sorcery.
  - **Lit:** filled with the clan colour and glowing, like the clan symbol in the header.
  - **Unlit:** a dark grey outline, no glow.
- **Every Discipline shows, for every character** (Caitiff and thin-bloods included).
- **Lit cards first: every Discipline with more than 0 dots**, in file order. Each card shows:
  - the symbol, the name, the dot count (big number plus pips);
  - the powers by level, as today, and rituals, ceremonies, formulae (with their level when given) and method;
  - **top right, like Core's "9 attributes":** dots without a power named, "1 dot unnamed" / "2 dots unnamed".
    Shown only when above 0. It replaces the "1 dot without a power named" line.
- **"Not learned yet · N" below the cards:** one dimmed row per Discipline at 0 dots (unlit symbol, name, empty
  pips, a fold arrow).
  - Folded on every visit; tapping a row unfolds it, tapping again folds it, like the receipts.
  - Order: the clan's own Disciplines first, then A to Z.
  - Unfolded, a row says "0 dots, not learned yet." and lists anything still written under it (powers, rituals,
    ceremonies, formulae). The power list from the books goes here in a later stage.
- **The lock shows.** While locked, a glowing "Locked" chip sits in the page head beside "From your file".
- **Unlocked, a dimmed row unfolds to tappable dots** ("Set Animalism to 1"), so a first dot needs no text editor.
  Tapping lights the Discipline: it moves up to the cards. Undo takes it back, as with any dots tap. Otherwise the
  unlocked view keeps stage 1 (tappable dots on the cards, the "Not one of …" note) until it is designed.
- Clan card, Blood Potency card and file notes stay as they are.

## Non-goals (this stage)

- The power list from the books, and suggested powers for open dots.
- Anything that depends on experience, including the "Record N XP spent?" offer.
- Picking or adding powers; rebuilding the `disciplines:` section (option B).
- The rest of the unlocked redesign (making the lock visible on every page, editing powers).

## Constraints

- **Own-words text only.** `public/discipline-art/` is under the same Dark Pack terms as `public/clan-art/` and
  `public/dice-art/`: it gets the same README, and `docs/DARK-PACK-LEGAL-NOTES.md` lists it.
- **Source PNGs live in the git-ignored `assets/dark-pack/`** (`disciplines/<key>.png`, renamed from the zip).
- **No change to the file format or either reader.** The 12 come from `DISCIPLINES` in `src/lib/sheet/names.ts`.
- **Offline:** the symbols must work offline like the clan art (precached and served from the cache).
- React Compiler rules. Phone tap targets stay at least 40 px. Test first; `npm run check` and
  `npm run test:e2e` green; the Windows visual baselines updated only deliberately.

## Approach

One sensible way: reuse the clan-art pipeline (potrace to a one-colour SVG, used as a CSS mask filled with the clan
colour, glow from a drop-shadow wrapper like `.mark-glow`), so the symbols match the clan logos and recolour with
any clan.
- Using the PNGs directly can't recolour only the white parts.
- Drawing our own symbols would avoid the Dark Pack terms, but the owner asked for these.

## Calls (approved with the mockup)

1. Dimmed rows list the clan's own Disciplines first, then A to Z.
2. Each dimmed row folds on its own; all start folded on every visit; the state isn't remembered.
3. A Storyteller-made Discipline (a name outside the 12) follows the same rule (lit above 0 dots, dimmed at 0) and
   uses a plain diamond outline for its symbol.
4. "N dots unnamed" is hidden at 0.
5. The "Locked" chip is on Powers only for now.
6. A Discipline at 0 dots that still has powers written under it stays dimmed; unfolding shows them, and the
   existing file notes flag them.
