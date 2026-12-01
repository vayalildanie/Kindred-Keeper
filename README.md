# Kindred Keeper

A fun little Character Sheet Manager for your beloved Kindred Character's (for *Vampire: The Masquerade* 5th Edition): Goal was to be a free, installable web app that works offline, and allows characters to be represented by a simple YAML file; letting the app track vitals from a session like Health, Hunger, Willpower, Humanity, as well as a dice roller that does the math of counting out your dice pool for you, also a small cmd line for a snappy terminal feel, like your a Nosferatu long accustomed to the SchreckNet.

Changes get auto-saved to your yaml, and a neon esthetic customized for each clan. 

**Use it:** https://vayalildanie.github.io/Kindred-Keeper/ (add it to your home screen; your characters stay in your own browser, so use More → Export now and then as a backup).

**Version 1.02.** Just added `willpower` (or `wp`) spends 1 Willpower to re-roll up to 3 normal dice, never Hunger dice;
`bloodsurge` (or `bs`) adds dice by Blood Potency to your next roll; `mend` heals superficial Health with blood and
`rest` recovers Willpower; rolls can be written `(brawl + resolve) diff 2` with an optional Rouse reminder; short
commands `r` (rouse), `rr` (reroll, free), `u` (undo); the dice preview numbers the dice; pools stop at 30 dice.
Type `help` in the app for every command. Since 1.01: the lock keeps play values live while freezing the build, a
Clan box on Story, roll history on export. Next: character creation. What is left: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Layout

| Path | What |
| --- | --- |
| `src/lib/sheet/` | The YAML character format: read, check, edit without damaging the text, import matching |
| `src/lib/rules/` | Dice, command line and vitals rules (pure, randomness injected) |
| `src/lib/storage/`, `src/lib/character/` | Browser storage, import/export, and the one hook the screens use |
| `src/components/neon/` | The Neon Nocturne screens, command bar, receipts and undo stack |
| `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Character template and the guide for writing one |
| `templates/examples/dracula.yaml` | A filled-in sample character to compare with the template |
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

The original code and docs are MIT, see [`LICENSE`](LICENSE).

**Not covered by MIT:** the clan symbols and lettering in [`public/clan-art/`](public/clan-art/) are traced from
Paradox Interactive's official World of Darkness asset pack (and the Dark Pack logo in
[`public/dark-pack/`](public/dark-pack/) comes from that pack unaltered) and are used under the Dark Pack Agreement, for free,
non-commercial use only. Clan and other game names are Paradox's trademarks, used under the same licence.
See [`docs/DARK-PACK-LEGAL-NOTES.md`](docs/DARK-PACK-LEGAL-NOTES.md).

Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with
permission. All rights reserved. For more information please visit worldofdarkness.com.

This app is not published, endorsed, or specifically approved by Paradox Interactive. For more about the World of
Darkness fan content policy visit worldofdarkness.com/dark-pack.
