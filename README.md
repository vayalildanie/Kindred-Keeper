# Kindred Keeper

A fun little Character Sheet Manager for your beloved Kindred Characters (for *Vampire: The Masquerade* 5th Edition): Goal was to be a free, progressive web app that works offline, as character data is locally maintained with a YAML file; letting the app track vitals from a session like Health, Hunger, Willpower, Humanity, as well as a dice roller that does the math of counting out your dice pool for you, also a small cmd line for a snappy terminal feel, like your a **Nosferatu** long accustomed to the **SchreckNet**.

Changes get auto-saved to your yaml, and a neon esthetic customized for each clan. 

**Use it:** https://kindred-keeper.dev (add it to your home screen; your characters stay in your own browser, so use More → Export now and then as a backup).
The same app is also at https://vayalildanie.github.io/Kindred-Keeper/. Each address keeps its own characters: to move one, export it at the old address and import it at the new one.

**Version 2.0** (live since 2026-12-29). The notes on your file now know your predator type: a Discipline it offers no longer gets
an out-of-clan note, and a missing specialty is pointed out. They show on Core too, and More can turn them off. A new character
starts as a Thin-blood.

**Version 1.14.** Generation now sets how low and how high Blood Potency can go, on Powers. Double-click or hold an
advantage or flaw on Story to change its name or its dots, up to 6. A skill holds one specialty per dot (Craft up to 5), and
you can buy them while spending XP. Tap a Discipline to add it to your roll. Character files marked `sheet: 1.05` to
`1.14` all open unchanged.

**Version 1.13.** While a character is unlocked, double-click or hold a skill on Core to add or remove its specialties,
and add convictions with their touchstones, advantages and flaws on Story. While you spend XP, a new advantage costs 3 XP
per dot.

**Version 1.12.** Give a roll a difficulty and the preview now shows its odds out of 100: success, failure, criticals,
messy criticals and bestial failures (switch it off under More → Settings). Willpower gets a preview too, showing which
dice stay and which are re-rolled. Notes take as many blank lines as you like and grow as you write. Character files marked
`sheet: 1.05` to `1.12` all open unchanged.

**Version 1.11.** A new **Diff** chip adds a difficulty to the roll you're typing, even before you pick any traits, and
the lit chips now run Diff, Blood Surge, Willpower, Rouse. The clan names are back to their larger size, and
shrink to fit short windows instead of disappearing. Character files marked `sheet: 1.05` to `1.11` all open unchanged.

**Version 1.10.** The left column folds down to its icons, and the app remembers your choice on each device. The middle
of every page keeps a comfortable width on large screens instead of stretching. Buttons are smaller with a mouse and
stay finger-sized on touch screens, the page icons are bigger, and the browser tab shows the app's icon. Character
files marked `sheet: 1.05` to `1.10` all open unchanged.

**Version 1.09.** Adds editors to Story (a notes journal, Concept, Sire, Ambition, Desire and a Predator Type
reference), one page margin throughout, smaller text and a neon app icon.

**Version 1.08.** Extends More's **Command Key** with four new boxes (**Hunger**, **Humanity**, **Earning XP**
including `help`, and **Healing Damage** last), regroups the command-line quick chips into play chips (`Rouse`,
`Blood Surge`, `Willpower` lit + `(dex, stealth)`, `(int, investigation)`, `(cha, persuasion)`) separated by a space from
lowercase housekeeping chips (`reroll`, `undo`, `redo`, `clear`, `help`), and removes the redundant `heal` command (use
`mend`, `rest`, or tap the damage boxes on Core). Character files marked `sheet: 1.05`, `1.06`, `1.07`, and `1.08` all
open unchanged (`min: "1.05"`).

**Version 1.07.** Command-line rolling now uses one strict parenthesized comma syntax across desktop and mobile —
`(dex, stealth)`, `(dex, stealth, -2) diff 1`, `(6)`, `(cha, dominate)` — with auto-pairing `(` → `()`, live skill
auto-completion on `,`, `)`, or space (4-letter prefixes `inti`, `perf`, `pers`, `stre` where 3 letters collide), and a
live **About to roll** preview as soon as a valid `(pool)` is typed, even without `diff`. Roll modifiers sit after `)`
joined by `+`: `specialty` (+1 die when a skill in the pool has a specialty on your sheet), inline `bs` (rolls 1 Blood
Surge Rouse check and the surged pool in one combined receipt), `diff N`, and `rouse` reminders. Adds `redo` (restoring
the exact undone dice and sheet changes without re-rolling), a **Blood Surge** quick chip, an **Aliases** key at the
bottom of Core, and a **Command Key** at the bottom of More. Character files marked `sheet: 1.05` and `sheet: 1.06`
continue to open unchanged. What is left: [`docs/ROADMAP.md`](docs/ROADMAP.md).

**Still in development:** until version 2.0, treat characters saved in the app as test data. An update that changes
the file format may remove characters saved by an older version (the app offers a download first). Your `.yaml`
files are your copy; import and export are YAML only.

## Layout

| Path | What |
| --- | --- |
| `src/lib/sheet/` | The YAML character format: read, check, edit without damaging the text, import matching |
| `src/lib/rules/` | Dice, command line and vitals rules (pure, randomness injected) |
| `src/lib/storage/`, `src/lib/character/` | Browser storage, import/export, and the one hook the screens use |
| `src/components/neon/` | The Neon Nocturne screens, command bar, receipts and undo stack |
| `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Character template and the guide for writing one |
| `templates/examples/dracula.yaml` | A filled-in sample character to compare with the template (`dracula-xp-test.yaml`: one with experience to spend; `danny-v.yaml`: a thin-blood alchemist) |
| `docs/DISCIPLINE-POWERS-CONTEXT.md` | Rules and notes for the power list |
| `data/powers/` | The power list: Discipline powers, rituals, ceremonies and formulae for the Powers tab (CC BY-SA 3.0) |
| `schema/sheet-fixtures/` | Shared YAML test cases (read by TypeScript and Python) |
| `tests/unit/`, `tests/e2e/` | Vitest + Testing Library; Playwright (desktop, phone, phone-webkit) |
| `python/` | Python checker for the YAML fixtures (test tool only) |

## Commands

Requires Node 24+ (and Python 3.12+ for the checker).

| What | Command |
| --- | --- |
| Dev site | `npm run dev` → http://localhost:3000 |
| Unit + component tests | `npm test` (watch: `npx vitest`) |
| Browser tests, all viewports | `npm run test:e2e` (one project: `npx playwright test --project=phone`) |
| Lint + types + unit + build | `npm run check` |
| Python checker | `cd python && python -m venv .venv && .venv/Scripts/python -m pip install "ruamel.yaml>=0.18" pytest && .venv/Scripts/python -m pytest -q` |

`npm run test:e2e` builds and serves on port 3123; stop any stale server on that port first.

## License

The original code and docs are MIT, see [`LICENSE`](LICENSE). MIT covers only those: three licences apply here, and
[`docs/DARK-PACK-LEGAL-NOTES.md`](docs/DARK-PACK-LEGAL-NOTES.md) has the full table.

**Not covered by MIT:** the clan symbols and lettering in [`public/clan-art/`](public/clan-art/), the dice symbols in
[`public/dice-art/`](public/dice-art/) and the Discipline symbols in [`public/discipline-art/`](public/discipline-art/) are
traced from Paradox Interactive's official World of Darkness asset pack (and the Dark Pack logo in
[`public/dark-pack/`](public/dark-pack/) comes from that pack unaltered); they are used under the Dark Pack Agreement, for
free, non-commercial use only. Clan, predator type and other game names are Paradox's trademarks, used under the same licence.
The power list in [`data/powers/`](data/powers/) is adapted from the [Paradox VTM wiki](https://vtm.paradoxwikis.com/Disciplines)
and shared under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (see its README).
The app icon (`assets/logo/`, `public/icons/`, `src/app/favicon.ico`) is not covered by MIT: its image came
from [SeekPNG](https://www.seekpng.com/ipng/u2q8t4q8r5e6a9q8_mark-of-cain-vinyl-decal-supernatural-tattoo-cain/), which marks it "Personal Use" and names no artist.

Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with
permission. All rights reserved. For more information please visit worldofdarkness.com.

This app is not published, endorsed, or specifically approved by Paradox Interactive. For more about the World of
Darkness fan content policy visit worldofdarkness.com/dark-pack.
