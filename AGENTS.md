<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# KindredKeeper: guide for engineers and agents

An installable, offline PWA character keeper for Vampire: The Masquerade 5th Edition. Each character is a
hand-editable **YAML file**. The app reads it, lets you tap to change tracked values and roll dice from a command
line, and writes every change back into the same text, keeping the user's comments and layout byte for byte.
The look is **Neon Nocturne**: dark, with the character's clan colour glowing through the interface.

## What is done (2.0 live on `main`: file notes, tests and kindred-keeper.dev)

Characters are **test data until version 2.0**. While the app is a proof of concept, a format change may drop
characters saved by an older version (the app offers a download first, then removes them). Keeping characters
safely across updates is a 2.0 goal; until then, don't add migrations for old saved characters.

- **Character format:** YAML reader, comment-preserving editor, import and export as YAML, re-import matching by
  `tracking.id`, a template and a newcomer guide. A Python reader gives the same results on shared fixtures. JSON is
  gone: no JSON import, export or notice (the pre-YAML notice was removed on 2026-12-03).
- **App:** five pages (Core, Powers, Story, Advance, More); command line with a dice preview that marks Hunger dice
  before you roll; numbered roll receipts (messy criticals, bestial failures, Willpower re-rolls, Rouse checks);
  `undo` (take back the last command), `redo` (bring back the last undone command with its exact original dice),
  `reroll` (undo the last roll, Rouse checks too, and run it again, free),
  `willpower` (1 Willpower to re-roll up to 3 normal dice), `bloodsurge` (dice by Blood Potency on the next roll, or
  inline with `(pool) bs`),
  `mend` (heal superficial Health with blood) and `rest` (recover Willpower); aliases `r`, `rr`, `u`, `wp`, `bs`;
  rolls strictly as `(pool)` with comma-separated traits/modifiers inside and `+`-separated modifiers (`diff N`,
  `specialty`, `bs`, `rouse [1-3]`) after `)`; numbered dice in preview and receipts;
  receipts that fold from their heading (on wide screens the whole side column folds away and comes back when a
  command runs; on phones the fold stays); several characters in browser storage.
- **Lock (More → Lock editing), since 1.01:** play values (Hunger, Health and Willpower damage, Humanity,
  stains, Rouse, Feed) always change and save at once, like an auto-save. Build values (dots, maximums,
  experience, Blood Potency, the clan chooser on Story) change only while unlocked. (1.05 changes this; see below.)
- **PWA:** manifest, icons, hand-written service worker (offline after one visit), "Update available" prompt.
- **Clan art:** the header badge shows the clan symbol and the page rail shows the clan's name lettering, both lit
  in the clan colour. Every logo is sized so its letters are the same height.
- **Dev tools:** a "Preview clan" bar (dev server only) to try any clan's colours and art without editing a file.
- **Hosting:** static export, deployed after CI passes on `main` to GitHub Pages and (since 2.0) to Cloudflare for `kindred-keeper.dev`.
- **1.03 (2026-12-01):**
  - **Dice symbols:** More → Settings → "Toggle Dice Symbols" shows the Dark Pack dice symbols on receipt dice
    (`public/dice-art/`, traced by `scripts/trace-dice-art.mjs`).
  - **Receipts:** one is open at a time; tap another to open it, tap its heading to fold it.
  - **One undo history:** taps on the sheet join the undo history, so `undo` walks back through taps and commands
    alike; undo removes the receipt and shows a note instead of printing one; a Willpower receipt says which roll it
    re-rolled ("re-roll of No.0001"). (1.05 keeps this history in the character file.)
  - **Commands:** `mend agg` (3 Rouse checks heal 1 aggravated Health), `rest agg` (1 aggravated Willpower),
    `remorse` (V5 Remorse check), `;` to run several commands, a tidied `help` list.
- **1.04 (2026-12-02), mostly the Powers tab:**
  - **Character format 1.04:** every file starts with `sheet: 1.04` (`src/lib/sheet/version.ts`, versions in
    `src/lib/sheet/data/format.json`, which also gives `APP_VERSION`) and lists all 12 Disciplines, each with a
    `dots:` line. Older or newer versions, the short form `auspex: 1`, a missing `dots:` line and missing Disciplines
    are refused with a message naming what to fix. Rituals, ceremonies and formulae can carry a level. Characters
    saved before 1.04 get a notice: download each, then remove them (removal asks first).
  - **Powers stage 1:** a Clan Disciplines card (Caitiff, thin-blood and unknown-clan wording), powers grouped by
    level, a short out-of-clan note while unlocked, and Discipline dots by tapping the pips (`setDisciplineDots` in
    `edit.ts`, which re-reads its result and refuses anything but that one change). Nothing is refused because of
    clan.
  - **Powers locked view:** every Discipline shows. Those with dots are lit cards with their Dark Pack symbol
    glowing in the clan colour (`public/discipline-art/`, traced by `scripts/trace-discipline-art.mjs`;
    `discipline-symbol.tsx`, precached for offline use) and "N dots unnamed" top right; those at 0 are dimmed rows
    under "Not learned yet · N" (clan's own first, then A to Z) that fold like receipts; a "Locked" chip while
    locked; unlocked, an unfolded row takes a first dot.
  - **Spending experience:** a "Spend experience" switch on Advance (unlocked only; off again after a lock, a
    change of character or a reload). While it is on, every raise on any tab is charged by the V5 table in the same
    tap, so one `undo` takes back the dot and its experience: the store's `build()` prices the sheet at the switch
    against the sheet now (`priceChanges` in `src/lib/rules/xp.ts`) and writes `experience.spent`. Lowering a raise
    refunds it; nothing is ever blocked; an undo past the start of the session restarts it. Advance lists this
    session's purchases and the full trait-cost table; a "Spending XP · N left" chip shows in the header on every
    page. Blood Potency has − / + on Powers while unlocked (`setBloodPotency` in `edit.ts`). Test character:
    `templates/examples/dracula-xp-test.yaml`.
  - **Power list** (`data/powers/powers.yaml`, rules in `docs/DISCIPLINE-POWERS-CONTEXT.md`): every power, ritual,
    ceremony and formula the Powers tab will offer, from the Paradox VTM wiki (CC BY-SA 3.0, credited; not MIT).
    Not used by the app yet; the owner is polishing it.
- **1.05 part A (live since 2026-12-07):**
  - **Character format 1.05:** `sheet: 1.05`; a 1.04 file is refused with a message naming both versions. More shows
    the app version and the format it opens.
  - **Receipts in the file:** a `receipts:` section the app writes (`src/lib/sheet/receipts.ts`; newest last, 30 at
    most), each receipt with its `changes` (before and after, `src/lib/sheet/changes.ts`). Rolls, taps, editing
    stretches and spending sessions are receipts, so `undo`, `reroll`, `willpower` and a waiting Blood Surge work
    across a reload, an export and an import. `undo` stops, naming the value, when something changed it since.
  - **Three states:** locked (play; the app opens locked, and an import locks it): commands run, a tap is a receipt
    (taps on the same values in a row merge). Unlocked (editing): no command line, a "Lock" line instead; one open
    `edit` receipt per stretch, closed by a lock. Spending: one open `spend` receipt, priced by the V5 table; the
    receipts are put away on every page, the clan is fixed, and Import, Export and Delete are off. A reload in the
    middle of a stretch or session resumes it, unlocked.
  - **Include Receipts** (More → Settings, on by default): Export keeps the receipts; off, it leaves them out. The
    "Include roll history" comments are gone.
- **1.05 part B (live since 2026-12-08):** buying powers.
  - **The power list in the app:** `src/lib/powers/` reads `data/powers/powers.yaml`, bundled as a generated
    `data.ts` (`npm run gen:powers`); amalgams and prerequisites are parsed (`prerequisite.ts`) and checked against
    the sheet (`qualify.ts`). Its credit shows on More.
  - **A dot asks for its power:** unlocked or spending, a new Discipline dot opens a picker (powers at or below the
    new level; for Blood Sorcery, Oblivion and Thin-blood Alchemy a free ritual, ceremony or formula next). While
    spending, an unmet amalgam or prerequisite is disabled; unlocked it is marked and allowed. "N to choose" and "Add
    ritual" buttons, a "which to drop" dialog when a dot is lowered, each power's card (hover, focus or tap).
  - **The `disciplines:` section is rebuilt** in one fixed layout whenever a power or rite changes
    (`src/lib/sheet/disciplines-section.ts`; the owner dropped "byte for byte" for this section on 2026-12-07).
    Receipts hold whole lists before and after, so `undo` takes back a session's dots, picks and experience at once.
  - **Experience:** as many new rites as dots gained are free; extra rites cost level × 3.
  - **Lock reminder:** locking, or ending a spending session, lists every power missing its amalgam or
    prerequisite, with "Keep editing" and "Lock anyway".
- **1.06 (live since 2026-12-08):** UI polish (`sheet: 1.05` files remain valid, `min: "1.05"`).
  - **Empty receipt dice guide:** `src/components/neon/dice-key.tsx` inside the empty receipt box (desktop rail and
    mobile Core) showing Normal (fail, success, crit) and Hunger (bestial, fail, success, messy) outcomes, adapting
    to Dice Symbols on/off.
  - **Powers tooltips & notes:** desktop hover/focus floats power cards without resizing Discipline boxes (edge-clamped);
    mobile keeps inline tap-to-open; `PowerCard` folds notes into `effect` in parentheses; `"From your file"` removed
    from Powers.
  - **Skill specialties draft:** `docs/skill-specialties.yaml` added for Craft, Academics, Science, and Performance.
- **1.07 (2026-12-09):** roll syntax overhaul (`sheet: 1.05` and `1.06` files remain valid, `min: "1.05"`).
  - **Strict parenthesized roll syntax:** every dice-pool roll uses `(pool)` with comma-separated terms (e.g.
    `(dex, stealth)`, `(dex, stealth, -2)`, `(6)`, `(cha, dominate)`) and `+`-separated modifiers after `)`
    (`diff N`, `specialty`, `bs`, `rouse [1-3]`). Typing `(` auto-pairs `()` with the cursor inside and shows the
    "About to roll" preview live even without `diff`.
  - **Aliases & auto-complete (`src/lib/rules/aliases.ts`):** 9 three-letter attribute aliases stay as typed; 27 skill
    prefixes (3 letters, or 4 on collisions: `inti`, `perf`, `pers`, `stre`) auto-expand on `,`, `)`, or space;
    Disciplines are never auto-completed and must be typed in full.
  - **`specialty`, inline `bs` & `redo`:** `specialty` checks `sheet.specialties` across skills in the pool and adds
    +1 die (refusing if none match); inline `(pool) bs` rolls 1 Blood Surge Rouse check, applies any Hunger rise, and
    rolls the surged pool in one combined receipt; `redo` (`redoReceipt` in `changes.ts` + per-character stack in
    `use-roll-log.ts`) restores the last undone receipt and its exact dice without re-rolling.
  - **Reference keys:** **Aliases** card at the bottom of Core and **Command Key** card (Dice Rolling, Rouse Rolls,
    Blood Surge Rolls, Willpower Rolls) at the bottom of More, plus a **Blood Surge** (`bs`) chip in the command bar.
- **1.08 (2026-12-09):** spec `docs/superpowers/specs/2026-12-09-v1.08-command-key-chips-design.md`, plan
  `docs/superpowers/plans/2026-12-09-v1.08-command-key-chips.md` (`sheet: 1.05`–`1.08` files all open, `min: "1.05"`).
  - **Eight-box Command Key:** adds **Hunger**, **Humanity**, **Earning XP** (plus `help` / `?`), and **Healing
    Damage** (last, covering `dmg`, `mend` by Blood Potency, and `rest` by Composure/Resolve).
  - **Regrouped chips with `clear`:** `Rouse`, `Blood Surge`, and `Willpower` (all `hot`) + fixed pools
    `(dex, stealth)`, `(int, investigation)`, `(cha, persuasion)`, a `chip-gap` spacer, then lowercase `reroll`,
    `undo`, `redo`, `clear`, `help`.
  - **`heal` removed:** dropped from `command.ts`, `run-command.ts`, `HELP_LINES`, and `COMMAND_NAMES` (use `mend`,
    `rest`, or tap Core's damage boxes; old saved `heal` receipts still undo).
- **1.09 (2026-12-14):** plan `docs/superpowers/plans/2026-12-14-v1.09-layout-margins.md` (`sheet: 1.05`–`1.09` files all
  open, `min: "1.05"`).
  - **Story editors (2026-12-10):** spec `docs/superpowers/specs/2026-12-10-v1.09-story-editors-design.md`. Notes
    journal, Concept/Sire/Ambition/Desire editors, reference-only Predator Type picker (`docs/predator-types.yaml`),
    remove-only advantages/flaws, Powers card layering below the sticky header.
  - **One page margin & cap:** `--gutter` (`36px`, `20px` on phones) and `--main-max: 1100px` centred on `.main`
    across every page, with a 25% smaller font scale (`10.5px` floor; Story's clan select stays `16px`).
  - **Trait columns 3 or 1:** `.traits` container on Core's Attributes and Skills cards switches `.cols` between
    one column and three at `40rem` (never two with the third wrapped under).
  - **Neon icon:** tab, favicon, and PWA icons rendered from `assets/logo/kindred-mark.png` as a blood-red neon
    outline on near-black (`npm run icons`, `scripts/icon-render.mjs`).
- **1.10 (2026-12-22):** spec `docs/superpowers/specs/2026-12-22-v1.10-compact-frame-design.md`, plan
  `docs/superpowers/plans/2026-12-22-v1.10-compact-frame.md`, approved look `docs/mockups/v1.10-look.html` (`sheet: 1.05`–`1.10`
  files all open, `min: "1.05"`; keep `"1.10"` quoted in `format.json`).
  - **Folding left column:** 160px with names, 64px folded to icons (names on hover and keyboard focus), remembered per
    device (`use-rail-open.ts`, `kk.rail`). Phones keep the bottom bar.
  - **The centre stops at its 1280 look:** `--main-max: 718px` on every page, with equal gaps either side in wider
    windows. From 1025 to 1279px the receipts column narrows first; at 1024px and less Core uses one column unless
    folding the receipts makes room.
  - **Control sizes** are variables on `:root` in `neon.css` (`--h-btn`, `--h-step` and so on): smaller with a mouse or
    trackpad, the 1.09 sizes on touch screens. Page icons are 20px everywhere; clan names have 22px letters.
  - **Tab icon:** linked in `layout.tsx` (Next.js only links `favicon.ico` by itself at the root address, so GitHub
    Pages showed none); `build-sw.mjs` fails a build without the link. Solid mark at 16 and 32px.
  - **Legal notes** refreshed: which licence covers what, and the app icon's source (SeekPNG, "Personal Use", artist unknown).
- **1.11 (2026-12-24, live):** spec `docs/superpowers/specs/2026-12-24-v1.11-diff-chip-clan-names-design.md`,
  plan `docs/superpowers/plans/2026-12-24-v1.11-diff-chip-clan-names.md`, approved look `docs/mockups/v1.11-look.html`
  (`sheet: 1.05`–`1.11` files all open, `min: "1.05"`).
  - **Diff chip:** first of the lit chips, now `Diff`, `Blood Surge`, `Willpower`, `Rouse`. It adds `diff 1` to the typed
    roll, or raises the number, and never runs it (`addDiff`, `diffNumber` in `command.ts`). On an empty line it writes
    `() diff 1`, which "About to roll" previews at 0 dice. The number stays selected while traits are tapped, so typing replaces it.
  - **Clan names** are back at the 1.09 size (28px letters) and shrink to fit short windows, before the page
    buttons do (no room is left below about 350px tall, or 430px with the tall buttons of 760 to 1199px widths). 1.10 hid them in short windows.
  - Lit chips stay readable when pointed at.
  - **Rooms, shared commands and Google login** are research only (`docs/superpowers/specs/2026-12-24-connectivity-rooms-research.md`); nothing is built.
- **1.12 (2026-12-25, live):** spec `docs/superpowers/specs/2026-12-24-v1.12-odds-willpower-notes-design.md`,
  plan `docs/superpowers/plans/2026-12-24-v1.12-odds-willpower-notes.md`, approved look `docs/mockups/v1.12-look.html`
  (`sheet: 1.05`–`1.12` files all open, `min: "1.05"`).
  - **Odds:** with a `diff`, "About to roll" shows the chances out of 100 (success, critical, messy critical, failure,
    bestial failure), counted exactly in `src/lib/rules/odds.ts`, never simulated. More → Settings → "Calculate the
    odds" turns them off (on by default, per device).
  - **Willpower preview:** typing `willpower` shows which dice stay and which are re-rolled, with the odds when the
    last roll had a `diff`, or says why it can't run. The Willpower chip writes the suggested dice, selected, and never
    runs them: as many normal dice as failed, 3 at most, the highest failed first (before 1.12, the lowest).
  - **Diff:** Tab or the Diff chip finishes a half-typed `di` as `diff 1`; an earlier command changed with Up keeps the change.
  - **An × on the preview** clears the command line; it shows only while a mouse is over the preview.
  - **Notes:** Shift+Enter adds as many lines as you like, Enter finishes (on touch screens Enter adds a line), the box
    grows from 3 to 15 lines, and the "Insert line break" button is gone. The writer (`setNotes` in `edit.ts`) keeps
    every blank line, and no longer refuses long notes in a character made from the template.
- **1.13 (2026-12-27, live):** spec `docs/superpowers/specs/2026-12-27-v1.13-specialties-convictions-design.md`,
  plan `docs/superpowers/plans/2026-12-27-v1.13-specialties-convictions.md`, approved look `docs/mockups/v1.13-look.html`
  (`sheet: 1.05`–`1.13` files all open, `min: "1.05"`).
  - **Specialties (Core, ordinary editing only):** a double-click or a press-and-hold on a skill's name opens its specialties: remove,
    pick a suggestion, or type one. Free, even though the V5 table says 3 XP (the owner's call for now). Suggestions come from
    `docs/skill-specialties.yaml`, which the owner edits by hand; run `npm run gen:specialties` after a change.
  - **Maximums:** the − / + for maximum Health and Willpower show only while unlocked or spending.
  - **Convictions & Touchstones (Story):** add and remove in any unlocked mode.
  - **Advantages and flaws (Story):** add in any unlocked mode. While spending, an advantage costs 3 XP per dot and a flaw 0;
    each is marked `from: play`, so it doesn't count toward the 7 and 2 creation dots. Removing one bought in the same session refunds it.
- **1.14 (2026-12-28, live):** spec `docs/superpowers/specs/2026-12-28-v1.14-generation-dots-limits-design.md`,
  plan `docs/superpowers/plans/2026-12-28-v1.14-generation-dots-limits.md`, approved look `docs/mockups/v1.14-look.html`
  (`sheet: 1.05`–`1.14` files all open, `min: "1.05"`).
  - **Generation (Powers, ordinary editing only):** its own card, and it sets the Blood Potency range (`src/lib/sheet/limits.ts`,
    `rules.json`). A thin-blood is always Blood Potency 0, 14th to 16th. A file outside the limits opens as written, with a note.
  - **Advantages and flaws (Story):** a double-click or a hold on a name changes its dots (1 to 6) and, in ordinary editing, its name.
    Only the dots held are shown. The 7 and 2 creation dots are gone (the owner's call for now): editing is free, spending tracks the cost.
    A thin-blood can add thin-blood merits and flaws.
  - **Specialties (Core):** one per dot, Craft up to 5. They open while spending too: 3 XP each, the first free in Academics, Craft,
    Performance and Science once the skill has a dot.
  - **Rolls:** while locked, a tap on a Discipline's name on Powers adds it to the roll.
  - **Command Shortcuts** (Core, was Aliases) and **Command Key** (More) fold, remembered per device.
  - **Predator type (Story):** the description sits beside the name; the creation reference is grouped, from separate fields in
    `docs/predator-types.yaml`.
  - **Danny V:** a thin-blood alchemist to try, `templates/examples/danny-v.yaml`.
  - **Patch (2026-12-28, live):** spec `docs/superpowers/specs/2026-12-28-v1.14-patch-design.md`, plan
    `docs/superpowers/plans/2026-12-28-v1.14-patch.md`. While locked, a tap on Story adds an advantage's dots to the roll, or subtracts a flaw's (never
    below 1 die). The roll line reads the name without anything in brackets: "Prey Exclusion (Mortals)" is `prey exclusion`. "Common
    Disciplines" on Powers (was Clan Disciplines) also names the predator type's Disciplines; Trait costs fold; the generation list shows
    names only; "6 dots" has no "the most"; each spelling of a name (`Iron Gullet`, `Iron-Gullet`) can be edited; Blood Potency − / +
    keep keyboard focus at a limit.
- **2.0 (2026-12-29, live at https://kindred-keeper.dev and on GitHub Pages, see `docs/superpowers/specs/2026-12-29-v2.0-domain-design.md`):** specs
  `docs/superpowers/specs/2026-12-28-v2.0-testing-design.md` and `2026-12-28-v2.0-file-notes-design.md`, plans of the same names
  (`sheet: 1.05`–`1.14` and `2.0` files all open, `min: "1.05"`).
  - **Notes on your file** (Core too, since 2.0, between Skills and Command Shortcuts): a Discipline the predator type offers gets no
    out-of-clan note (it still costs the out-of-clan price), and a missing predator type specialty gets one
    (`src/lib/predators/offers.ts`, from `docs/predator-types.yaml`; the Python reader does the same).
  - **More → Settings → "Notes on Your File"** hides them on that device (`kk.fileNotes`), never in the character file.
  - **A new character is a Thin-blood**, locked, with no notes. Leaving Thin-blood starts Blood Potency at 1.
  - **`undo` and `redo` keep superficial damage** when damage turned boxes aggravated (lost in 1.14).
  - **Tests:** a second copy of the V5 rules, random play, spending and file edits, deliberate breaks; see "Rules that bite".
- **Not done yet:** character creation (tabled), Impaired dice penalties, the deferred minor bugs. Full list:
  `docs/ROADMAP.md`.

## Run it on a new machine

Needs **Node 24+** (and Python 3.12 only for the Python checker). From the repo root:

```bash
npm ci                      # install exact dependencies from package-lock.json
npm run dev                 # dev server at http://localhost:3000 (shows the Preview clan bar)
npm test                    # unit and component tests (Vitest); watch mode: npx vitest
npm run check               # lint + typecheck + unit tests + production build (what CI runs first)
npx playwright install --with-deps chromium webkit   # once per machine, for browser tests
npm run test:deep           # the random checks again: a new seed and 10 times the cases (minutes; before a release)
npm run test:breaks         # breaks one rule at a time in copies; every break must fail a test (about 4 minutes; before a release)
npm run test:e2e            # browser tests: desktop Chrome, Pixel 7, iPhone 14 (builds and serves on :3123)
npm run build && npm start  # static export to out/ (plus out/sw.js), served at http://localhost:3000
```

**Deploy:** pushing to `main` runs CI; when it passes, `.github/workflows/pages.yml` builds with
`NEXT_PUBLIC_BASE_PATH=/Kindred-Keeper` and publishes `out/` to https://vayalildanie.github.io/Kindred-Keeper/.
`.github/workflows/cloudflare.yml` builds the same commit for the root address and publishes it to the Cloudflare Worker
`kindred-keeper` (`wrangler.jsonc`, `public/_headers`); the domain is connected in Cloudflare's dashboard. Both publish only this
repository's own pushes. The site is a static export (no server code); any absolute URL to a public file must go through `withBase()`
(`src/lib/base-path.ts`). To try the Pages build locally (PowerShell): `$env:NEXT_PUBLIC_BASE_PATH='/Kindred-Keeper';
npm run build; npm start`, then open http://localhost:3000/Kindred-Keeper/.

Python checker: `cd python && pip install "ruamel.yaml>=0.18" "pytest>=8" && python -m pytest -q`.

Visual screenshot baselines exist for Windows only. On macOS or Linux, `tests/e2e/visual.spec.ts` fails until you
create that system's baselines once with `npx playwright test tests/e2e/visual.spec.ts --update-snapshots`.

## Read in this order

1. `docs/CHARACTER-FORMAT.md` and `templates/character.yaml`: what a character file looks like. Everything serves this.
2. `docs/AGENT-CONTEXT.md`: architecture, V5 rules as implemented, decisions. `docs/ROADMAP.md`: done and left.
3. `src/lib/sheet/` (its `AGENTS.md`): the core, no React. YAML text to a typed `Sheet` plus warnings, and
   comment-preserving edits; `schema/sheet-fixtures/` holds the shared input/output cases.
4. `src/lib/rules/` (its `AGENTS.md`): dice, the command line, aliases and the V5 rules as implemented.
   `src/lib/powers/` (its `AGENTS.md`): the bundled power list, amalgams and prerequisites.
5. `src/lib/storage/` (`sheets.ts`: localStorage, `kk.sheet.*` keys; `import-file.ts`: import and export) and
   `src/lib/character/use-active-sheet.ts`, the one hook the screens use. Every tap goes through its `edit()`.
6. `src/components/neon/` (its `AGENTS.md`): the frame, command line, receipts, undo stack and pages. Styles:
   `src/app/neon.css`; clan colours: `src/lib/clans.ts`.
7. PWA and hosting: `scripts/sw.template.js` (strategy), `scripts/build-sw.mjs` (precache list, writes `out/sw.js`),
   `src/lib/pwa/register-sw.ts`, `src/lib/base-path.ts`, `scripts/serve-out.mjs` (local static server),
   `.github/workflows/pages.yml` (deploy).
8. Clan art: `scripts/trace-clan-art.mjs` turns PNGs into the SVGs in `public/clan-art/` and writes
   `src/lib/clan-logo-metrics.json`; `src/lib/clan-art.ts` sizes the rail logos.

Tests mirror the source: `tests/unit/<area>/`, browser tests in `tests/e2e/`. `tests/support/` holds the V5 rules written a
second time (dice, damage tracks, prices), sample characters and random-play helpers; `tests/breaks/breaks.ts` lists the
deliberate breaks. Layers import one way:
`lib/sheet` → `lib/rules` and `lib/storage` → `lib/character` → `components`.

## Rules that bite

- **Test first.** Write the failing test, watch it fail, then make it pass. `npm run check` and `npm run test:e2e`
  must be green before a commit.
- **A new rule brings its tests:** its edges by hand, a generated check (`fast-check`) where it has many combinations, and a
  deliberate break in `tests/breaks/breaks.ts`. A break no test notices gets a test; `invisible` is only for one a player
  could never see. `tests/support/` never imports a value from `src/lib/rules/`, or a wrong rule would agree with itself.
- **`fc.assert` returns a promise** in `fast-check` 5: always `await` it, or a failing check passes.
- **React Compiler is on.** Don't change `ref.current` while rendering (read, then write), and don't call storage
  reads during render: keep such values in `useState` and refresh them explicitly.
- **Never rewrite the user's file wholesale.** Edits go through `src/lib/sheet/edit.ts`; a value the editor can't
  change surfaces as `editError`, never a silent failure. Two sections are the app's to rewrite whole: `receipts:`
  and (since 1.05 part B) `disciplines:`, in its fixed layout.
- **Dark Pack licence:** own-words text only, except the power list's credited CC BY-SA wiki text in
  `data/powers/` (see `docs/DARK-PACK-LEGAL-NOTES.md`, "Power list"); the notice is `CREDITS.darkPack.text`, verbatim. `public/clan-art/`
  is traced from Paradox's official asset pack: fine for free, non-commercial use, not MIT, and the first thing to
  replace if the project is ever monetised (full list in `docs/DARK-PACK-LEGAL-NOTES.md`). The source PNGs live in
  the git-ignored `assets/dark-pack/` (see its README); re-run `node scripts/trace-clan-art.mjs` after changing them.
  `public/dice-art/` (dice symbols, `node scripts/trace-dice-art.mjs`) and `public/discipline-art/` (Discipline
  symbols, `node scripts/trace-discipline-art.mjs`) are under the same terms.
- **Never commit real character files** (only anonymised fixtures), and never push or change GitHub settings without the owner's
  go-ahead.

## Context files, in reading order

| File | What it gives you |
| --- | --- |
| `AGENTS.md` (this file; `CLAUDE.md` just includes it) | Overview, setup commands, code map, rules |
| `docs/HANDOFF.md` | Current state, carry-forward notes and the hand-off prompt for a new agent |
| `docs/ROADMAP.md` | The one task list: decisions, Now, Next, Later, Done |
| `docs/AGENT-CONTEXT.md` | Architecture and the V5 rules as implemented |
| `docs/CHARACTER-FORMAT.md` | The YAML character format, written for newcomers (`templates/examples/dracula.yaml` is a filled-in sample) |
| `docs/DISCIPLINE-POWERS-CONTEXT.md` | Discipline Powers Context Doc: the rules and notes for the power list in `data/powers/powers.yaml` (every power, ritual, ceremony and Thin-blood Alchemy formula under the 12 Disciplines, levels 1 to 5, from the Paradox VTM wiki, all 17 of its columns): approved books, what each field means, totals, naming variants and how to update the list. The effect and notes are the wiki's wording (CC BY-SA 3.0), which the app may show as written with credit. A working draft the owner is polishing; the unlocked Powers design will build on it |
| `docs/DARK-PACK-LEGAL-NOTES.md` | What the Dark Pack allows, and which files to replace before any monetisation |
| `docs/superpowers/README.md` | Which design docs and step plans are current |

## Hand-off prompt for the next session

The prompt to paste into a new agent is in `docs/HANDOFF.md` ("Hand-off prompt").
