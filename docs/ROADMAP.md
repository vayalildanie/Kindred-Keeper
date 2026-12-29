# KindredKeeper roadmap

The one task list. Updated 2026-12-28 (1.14 live on `main`; its patch too). Architecture and rules: `docs/AGENT-CONTEXT.md`. Character file format:
`docs/CHARACTER-FORMAT.md`. Hand-off for a new chat: `docs/HANDOFF.md`. Specs and plans: `docs/superpowers/README.md`.

## Decisions

| Decision | Choice |
| --- | --- |
| Where the product lives | Its own repo, github.com/vayalildanie/Kindred-Keeper (this folder is the root), split out on 2026-11-29 with its full history. The old private workspace repo keeps the inspiration reference and real character files; neither ever enters this repo. |
| Character format | **YAML**, one file per character, written by hand or from `templates/character.yaml`. Spec: `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md`. |
| Look | **Neon Nocturne** (mock-up `docs/mockups/e4-neon.html`): command line with dice preview, numbered roll receipts, clan colour with glow. Plain CSS in `src/app/neon.css` plus Tailwind v4; no component library. |
| Storage | Browser only (localStorage, `kk.sheet.*` keys). The stored value is the user's YAML text; taps edit single values and keep comments and layout. Since 1.05 the receipts (rolls, taps, editing stretches, spending sessions; 30 at most) live in that text too, in a `receipts:` section the app writes. |
| PWA | Installable, offline after first visit, update prompt. Hand-written service worker (`scripts/sw.template.js`, built by `scripts/build-sw.mjs`). |
| Second reader | `python/kk_sheet/` reads the same files; `schema/sheet-fixtures/` keeps it in step with the TypeScript reader. |
| Hosting | **GitHub Pages**: static export built with `NEXT_PUBLIC_BASE_PATH=/Kindred-Keeper`, published by `.github/workflows/pages.yml` after CI passes on `main`. Players' data stays in their own browsers. |
| Releases | Named "Kindred-Keeper version X" in commits and `APP_VERSION` (set by `app` in `src/lib/sheet/data/format.json`, exported from `src/config/site.ts`, shown on More). |
| Saved characters before 2.0 | **Test data.** The app is a proof of concept until version 2.0: a format change may remove characters saved by an older version, after a notice that offers a download (owner, 2026-12-03). Keep that notice; don't build migrations for old saved characters. Keeping characters across updates is a 2.0 goal. |
| Import and export | **YAML only.** JSON is out of the plan: no JSON import, export or notice (the pre-YAML notice was removed 2026-12-03; old `kk.doc.*` keys are simply ignored). |

## Test method (every change)

1. **Behaviour (Vitest + Testing Library, jsdom):** write the failing test first, by role and accessible name.
   Dice take an injected `rng`, so roll tests are exact.
2. **Layout (Playwright):** `desktop` Chromium 1280×800, `phone` Pixel 7, `phone-webkit` iPhone 14. Specs assert
   invariants: no horizontal scroll, tap targets ≥ 44 px on phones, the right navigation per width.
3. **Many combinations:** every roll modifier, trait and price is tried, and random sequences of commands, spending sessions and
   file edits (`fast-check`, a fixed seed in `npm test`) are compared with a second copy of the rules in `tests/support/`.
4. **Before a release:** `npm run test:deep` (a new seed, 10 times the cases) and `npm run test:breaks` (each rule broken on
   purpose in a copy; a test must notice).
5. **Visual baselines** (`tests/e2e/visual.spec.ts`) only for signed-off screens; win32 only for now.

## Version 1.09 (Story editors and the Powers hover fix; layout entry under Done)

[Confirmed design](superpowers/specs/2026-12-10-v1.09-story-editors-design.md) · [Native TDD implementation plan](superpowers/plans/2026-12-10-v1.09-story-editors.md). Implemented and verified: Notes journal at the top of Story (editable in every mode, surviving purchase undo), Concept/Sire/Ambition/Desire editors (unlocked only), reference-only Predator Type picker (`docs/predator-types.yaml`, 18 types, custom names preserved on import), remove-only advantages/flaws with confirmation and no XP cost/refund, and Powers/Predator Type card layering below the sticky header. Paid flaw buy-off waits for the XP-calculator redesign.

## Version 2.0 (in progress, branch `v2.0-file-notes`, not live)

- [x] **Tests** (`superpowers/specs/2026-12-28-v2.0-testing-design.md`): rolls, commands, experience and character files, as
  under Test method. They found one bug, live in 1.14 and fixed on the branch: `undo` and `redo` lost the superficial number
  after damage turned superficial boxes aggravated.
- [x] **File notes** (`superpowers/specs/2026-12-28-v2.0-file-notes-design.md`): predator types, notes on Core, the switch on
  More, a blank Thin-Blood, format 2.0 and the template.
- [ ] **The move to `kindred-keeper.dev`** on Cloudflare: not designed yet. 2.0 is released with it.

## Later

- [ ] **Character creation (tabled 2026-12-14, no version yet).** The draft spec was removed from the repo; it is in git
  history (`git show 344013b:docs/superpowers/specs/2026-11-30-character-creation-design.md`). Its decisions: the guide
  shows only while unlocked; attributes deal one at 4, three at 3, four at 2, one at 1, counting down until all nine are
  placed; skills offer three spreads (Jack of all trades: 1×3, 8×2, 10×1; Balanced: 3×3, 5×2, 7×1; Specialist: 1×4, 3×3,
  3×2, 3×1) chosen in a box like Story's clan chooser and remembered per character; guides never block; the reader must
  tell a blank value from a default. Open: the commented template and the `humanity: 5` short form. Task list:
  - **Owner:** polish `data/powers/powers.yaml` (rebuilt 2026-12-03 from the Paradox VTM wiki, moved to YAML
    2026-12-06: 293 entries from approved books, 119 marked `approved_book: false`, all 17 wiki columns; 97 owner-checked; 36 of those checked entries are
    marked not approved until an approved book is named; Obeah, Creatio Ignis and Dampen the Fear may be old names of Panacea,
    Antebrachia Ignium and Douse the Fear).
  - Allow importing an empty site template (still rejecting malformed YAML) and open it unlocked instead of locked.
  - A creation guide on Core while unlocked: attribute counts (one at 4, three at 3, four at 2, one at 1), a
    skill-spread box (Jack of all trades, Balanced, Specialist), and Clan selection, counting down until everything is placed.
  - The reader tells a blank value from a default (a blank attribute from a 1), so the guide knows a file is empty.
  - A fully commented template with a placeholder for every value of a vampire; `templates/examples/dracula.yaml`
    is the filled-in comparison.
  - The 7 dots of advantages and 2 of flaws, taken out of Story in 1.14, belong to this guide.
  - `humanity: 5` short form: accept it, or warn (today it silently reads as 7).
  - Tapping a trait name on Core already adds it to the roll while locked (`addTrait` in `command.ts`, which
    also puts it inside brackets; unlocked there is no command line since 1.05). Confirm with the owner whether locked taps on the dots should do anything more.

- [ ] **Editing on Powers:** disciplines. (Story's merits, backgrounds, loresheets, flaws, convictions and touchstones
  can be added and removed since 1.13.) Powers is
  staged (spec `docs/superpowers/specs/2026-12-01-powers-page-stage1-design.md`): stage 1 done (1.04); stage 2
  adds, changes and removes powers, rituals, ceremonies and formulae; stage 3 adds and removes whole Disciplines.
  Owner decisions (2026-12-02), not yet designed: stage 2 may rebuild the `disciplines:` section (option B) as long
  as editing is controlled and the file stays clean, keeping same-line comments; it builds on the fixed 1.04 shape
  (all 12 listed, ritual, ceremony and formula levels). Experience is charged by the spending session (Done), never
  blocking.
- [ ] **Left from 1.03, Willpower and Health:** Impaired dice penalties (today Core only shows an "Impaired" tag and
  `willpower` refuses when Impaired; no roll loses dice); optional aliases for `mend` and `rest`. (`mend agg` and
  `rest agg` shipped in 1.03.)
- [ ] **Deferred minors:**
  - two browser tabs editing the same character overwrite each other (no `storage` listener);
  - the inline confirmations don't take keyboard focus;
  - `(dex) diff 2rouse` names "diff" in its error; a Willpower re-roll receipt doesn't repeat a roll's Rouse
    reminder (the original receipt keeps it);
  - editor: `setPath` throws on YAML aliases and keyless flow values; a name given as an alias gets a misleading
    error; Python and TypeScript differ on rare inputs.
- [ ] **Version 2.0, the finished app:** keep saved characters across updates (move them to the new format instead
  of download-then-remove); then retire the old-format notice.
- [ ] **PWA finish:** precache `/character-template.yaml`; Lighthouse installability check in CI; Linux visual baselines.
- [ ] **Next after 1.14: move to `kindred-keeper.dev`** (the owner's Cloudflare domain; drops the `/Kindred-Keeper` path, so
  build without `NEXT_PUBLIC_BASE_PATH`), with updates applied automatically and no "Update available" pop-up. It needs its own
  design first. Browsers keep characters per address: players must export before the move and import after
  it, and reinstall the app if they installed it. See "What the agreement does not mention" in
  `docs/DARK-PACK-LEGAL-NOTES.md`.
- [ ] **Rooms, shared commands and Google login (research only, not scheduled):** room codes, a Storyteller running
  commands on players' characters, a log per player, chat later, on Firebase. Research and the owner's open questions:
  `docs/superpowers/specs/2026-12-24-connectivity-rooms-research.md`.
- [ ] **Before any monetisation:** replace the Paradox material listed in `docs/DARK-PACK-LEGAL-NOTES.md`
  (`public/clan-art/`, `public/dice-art/`, `public/discipline-art/`, `public/dark-pack/`).

## Done

- [x] **1.14 patch (2026-12-28, live):** advantages add and flaws subtract in a roll, by tap on Story or by name;
  Common Disciplines names the predator type's Disciplines; Trait costs fold; shorter generation list and dot wording; each spelling of a
  name can be edited; Blood Potency buttons keep keyboard focus. Spec: `docs/superpowers/specs/2026-12-28-v1.14-patch-design.md`,
  plan: `docs/superpowers/plans/2026-12-28-v1.14-patch.md`.
- [x] **1.14 (2026-12-28, live: generation, dots and limits):** generation sets the Blood
  Potency range, and thin-bloods stay at 0; advantages and flaws change name and dots in place, 1 to 6, with no creation limit;
  one specialty per dot (Craft 5), bought while spending with a free first one in four skills; Disciplines join a roll with a
  tap; Command Shortcuts and Command Key fold; the predator description sits beside its name; Danny V, a thin-blood sample.
  Spec: `docs/superpowers/specs/2026-12-28-v1.14-generation-dots-limits-design.md`,
  plan: `docs/superpowers/plans/2026-12-28-v1.14-generation-dots-limits.md`.
- [x] **1.13 (2026-12-27, live: specialties, convictions, advantages and flaws):** a double-click or
  a hold on a skill opens its specialties while editing; maximum Health and Willpower change only while unlocked or spending;
  convictions with touchstones, advantages and flaws can be added on Story; an advantage bought while spending costs 3 XP per
  dot and is marked `from: play`. Spec: `docs/superpowers/specs/2026-12-27-v1.13-specialties-convictions-design.md`,
  plan: `docs/superpowers/plans/2026-12-27-v1.13-specialties-convictions.md`.
- [x] **1.12 (2026-12-25, live: odds, Willpower preview, Notes):** odds out of 100 in "About to
  roll" when there's a `diff`, counted exactly, with a "Calculate the odds" switch; a Willpower preview of the dice kept
  and re-rolled, and a chip that writes the suggested dice; Tab and Diff finish a half-typed `di`; an × clears the line;
  Notes keep every blank line and grow to 15 lines, with no button. Spec: `docs/superpowers/specs/2026-12-24-v1.12-odds-willpower-notes-design.md`,
  plan: `docs/superpowers/plans/2026-12-24-v1.12-odds-willpower-notes.md`.
- [x] **1.11 (2026-12-24, live: Diff chip, clan names):** `Diff` adds or raises a difficulty in the
  typed roll and previews `() diff 1` before any trait is picked; lit chips run Diff, Blood Surge, Willpower, Rouse and
  stay readable on hover; clan names are back to 28px letters and shrink in short windows instead of hiding. Spec:
  `docs/superpowers/specs/2026-12-24-v1.11-diff-chip-clan-names-design.md`, plan:
  `docs/superpowers/plans/2026-12-24-v1.11-diff-chip-clan-names.md`.
- [x] **1.10 (2026-12-22, live: compact frame, tab icon, legal notes):** the left
  column folds to icons (`kk.rail`); the centre stops at its 1280 look (`--main-max: 718px`) on every page; smaller
  buttons for a mouse or trackpad (touch keeps the 1.09 sizes); 20px page icons; 22px clan letters; Story's Remove
  button is 44px on phones as intended; the tab icon is linked under the GitHub Pages path and solid at tab size; the
  Dark Pack notes cover 1.10. Spec: `docs/superpowers/specs/2026-12-22-v1.10-compact-frame-design.md`, plan:
  `docs/superpowers/plans/2026-12-22-v1.10-compact-frame.md`.
- [ ] **Owner, for the legal notes:** replace the app icon with an original mark before promoting the site
  (`assets/logo/kindred-mark.png` is a SeekPNG image marked "Personal Use", probably a *Supernatural* design); send
  Paradox the draft message in `docs/DARK-PACK-LEGAL-NOTES.md` if you want an answer on the public repo and the domain.

- [x] **1.09 (2026-12-14, layout, margins & neon icon):** one `--gutter` (`36px` desktop, `20px` phone), centred
  `--main-max: 1100px` on `.main` across every page, and 25% smaller font scale (`10.5px` floor); `.traits` container (`40rem`) makes Core's attribute and skill
  columns 3 or 1 (never 2); neon-outline app icon (`assets/logo/kindred-mark.png`, `scripts/icon-render.mjs`,
  `npm run icons`). Plan: `docs/superpowers/plans/2026-12-14-v1.09-layout-margins.md`.

- **1.08 (2026-12-09):** spec `docs/superpowers/specs/2026-12-09-v1.08-command-key-chips-design.md`, plan
  `docs/superpowers/plans/2026-12-09-v1.08-command-key-chips.md`.
  - **Command Key (More):** added **Hunger**, **Humanity**, **Earning XP** (plus `help` / `?`), and **Healing
    Damage** (last, covering `dmg`, `mend` by Blood Potency, and `rest` by Composure/Resolve) for eight boxes total.
  - **Command-line chips:** `Rouse`, `Blood Surge`, and `Willpower` (all `hot`) + fixed pools `(dex, stealth)`,
    `(int, investigation)`, `(cha, persuasion)`, a `chip-gap` spacer, then lowercase `reroll`, `undo`, `redo`, `clear`,
    `help`.
  - **Removed `heal`:** removed from parser, runner, `applyHeal`, `HELP_LINES`, and `COMMAND_NAMES`; use `mend`,
    `rest`, or Core's damage boxes (old saved `heal` receipts still undo). `sheet: 1.05`–`1.08` files all open
    (`min: "1.05"`).
- **1.07 (2026-12-09):** spec `docs/superpowers/specs/2026-12-09-v1.07-roll-syntax-design.md`, plan
  `docs/superpowers/plans/2026-12-09-v1.07-roll-syntax.md`.
  - **Strict parenthesized roll syntax & aliases:** all dice-pool rolls use `(term, term)` with `+`-separated modifiers
    after `)` (`(dex, stealth)`, `(dex, stealth, -2) diff 1`, `(6)`, `(cha, dominate)`,
    `(dex, stealth) specialty + bs + diff 2`); bare rolls and `+` inside `(...)` are refused. Single-source alias table
    in `src/lib/rules/aliases.ts`: 9 3-letter attributes stay as typed, 27 skills auto-expand on `,`, `)`, or space
    (`inti`, `perf`, `pers`, `stre` use 4 letters), and 12 Disciplines never auto-complete.
  - **Auto-pairing & live preview:** `CommandBar` auto-pairs `(` → `()`, deletes empty `()` on Backspace, and steps over
    `)`, showing the live **About to roll** preview even without `diff`; adds **Blood Surge** (`bs`) and **Redo**
    (`redo`) quick chips.
  - **`specialty` & inline `bs`:** `specialty` checks `sheet.specialties` across skills in the pool (+1 die max, refused
    if none match); inline `(pool) bs` previews Blood Potency surge dice, rolls 1 Blood Surge Rouse check, updates
    Hunger, and rolls the surged pool in one combined receipt showing a Blood Surge Rouse strip.
  - **`redo` & reference keys:** `redoReceipt` in `src/lib/sheet/changes.ts` + per-character `{ expectedTopNo, stack }`
    in `useRollLog` restores undone receipts and exact dice without re-rolling (invalidating cleanly on out-of-band taps,
    edits, or new commands); **Aliases** card at the bottom of Core and **Command Key** card (`Dice Rolling`, `Rouse
    Rolls`, `Blood Surge Rolls`, `Willpower Rolls`) at the bottom of More. `sheet: 1.05` and `sheet: 1.06` files remain
    valid (`min: "1.05"`).
- **1.06 (2026-12-08, live):** plan `docs/superpowers/plans/2026-12-08-v1.06-ui-polish.md`.
  - Empty receipt box (desktop rail and mobile Core) shows a Normal & Hunger dice guide (fail, success, crit, bestial,
    messy) that adapts to the Dice Symbols setting (`src/components/neon/dice-key.tsx`).
  - Powers details float as a non-resizing, edge-clamped hover/focus tooltip on desktop while staying inline on tap for
    mobile; `PowerCard` appends notes in parentheses to `effect`.
  - Removed `"From your file"` badge from the Powers page.
  - Added starter free Skill Specialties draft list in `docs/skill-specialties.yaml` (Craft, Academics, Science,
    Performance). `sheet: 1.05` files remain valid (`min: "1.05"`).
- **1.05 part B (2026-12-08, live):** spec
  `docs/superpowers/specs/2026-12-03-v1.05-design.md` (part B), plan `docs/superpowers/plans/2026-12-07-v1.05-part-b.md`.
  - The power list is bundled (`src/lib/powers/`, `npm run gen:powers`), with amalgams and prerequisites checked
    against the sheet.
  - A new Discipline dot asks for its power, then a free ritual, ceremony or formula; while spending an unmet amalgam
    or prerequisite is blocked, unlocked it is marked and allowed. "N to choose", "Add ritual", a drop dialog when a
    dot is lowered, cards for each power (with the wiki credit on More).
  - The `disciplines:` section is rebuilt in a fixed layout on every power or rite change; receipts hold whole lists,
    so one `undo` takes back a session's dots, picks and experience. Each new dot brings one free rite.
  - A reminder at Lock (and at the end of spending) lists powers missing what they need.
- **1.05 part A (live since 2026-12-07):** spec
  `docs/superpowers/specs/2026-12-03-v1.05-design.md` (part A), plan `docs/superpowers/plans/2026-12-07-v1.05-part-a.md`.
  - **Character format 1.05:** `sheet: 1.05` on every file; a 1.04 file is refused with a message naming both
    versions. More shows the app version and the format it opens.
  - **Receipts in the file:** a `receipts:` section (newest last, 30 at most) that the app writes; each receipt keeps
    what it changed (`changes`, before and after). Rolls, taps, editing stretches and spending sessions are all
    receipts, so they outlast a reload, an export and an import. `undo` takes back the newest receipt from the file,
    and stops with a message when a value has changed since; `reroll`, `willpower` and a waiting Blood Surge also
    come from the file.
  - **Three states:** locked (play: commands run, taps are receipts, taps on the same values in a row merge),
    unlocked (editing: no command line, a "Lock" line instead; one open `edit` receipt per stretch, closed by a lock),
    spending (one open `spend` receipt priced by the V5 table, receipts put away on every page, the clan fixed, no
    import, export or delete). The app opens locked; an imported character starts locked; a reload mid-stretch
    resumes it, unlocked.
  - **Include Receipts** (More → Settings, on by default) keeps the receipts in an export. The old "Include roll
    history" comments are gone.
- **1.04 (2026-12-02, live), mostly the Powers tab:**
  - **Character format 1.04** (spec `docs/superpowers/specs/2026-12-02-format-1.04-design.md`): `sheet: 1.04` on
    every file, all 12 Disciplines in the long form with `dots:`, refusals that name what to fix (old or newer
    version, short form, no `dots:`, Disciplines missing), levels for rituals, ceremonies and formulae, a
    download-then-remove notice for characters saved before 1.04 (removal asks first), the template and the Dracula
    sample in the new form, and the Python checker in step.
  - **Powers stage 1** (spec `docs/superpowers/specs/2026-12-01-powers-page-stage1-design.md`): a Clan Disciplines
    card (the in-clan list; Caitiff, thin-blood and unknown-clan wording), powers grouped by level, dots without a
    named power, a short "Not one of <clan>'s Disciplines" note while unlocked, and Discipline dots by tapping the
    pips (`setDisciplineDots`, re-read before saving; undoable). Nothing is refused because of clan.
  - **Powers locked view** (spec `docs/superpowers/specs/2026-12-02-powers-locked-view-design.md`): every
    Discipline shows: lit cards (dots above 0) with the Dark Pack Discipline symbols traced into neon
    (`public/discipline-art/`, precached for offline), "N dots unnamed" top right; dimmed, folding "Not learned yet ·
    N" rows (clan's own first, then A to Z); a "Locked" chip; unlocked, a first dot from an unfolded row.
  - **Spending experience** (spec `docs/superpowers/specs/2026-12-03-xp-spending-design.md`): a "Spend experience"
    switch on Advance; while on, every raise on any tab is charged by the V5 table in the same tap (one undo takes
    back both), lowering refunds, nothing is blocked, an undo past the session's start restarts it. Advance lists
    this session's purchases and the full trait-cost table; a "Spending XP · N left" header chip on every page; Blood
    Potency − / + on Powers (`setBloodPotency`). `templates/examples/dracula-xp-test.yaml` (300 earned, 85 spent) is
    the test character.
  - **Discipline Powers Context Doc** (`docs/DISCIPLINE-POWERS-CONTEXT.md`, 2026-12-03; the list moved to
    `data/powers/powers.yaml` on 2026-12-06): every power, ritual, ceremony and formula under the 12 Disciplines;
    counts are in Next above. Not used by the app yet.
- **1.03 (2026-12-01):**
  - **Remorse** (`remorse`): one normal die per empty Humanity box (10 − Humanity − stains, at least 1), never
    Hunger dice; any success clears the stains and keeps Humanity, none costs 1 Humanity and the stains clear too.
    Not a roll Willpower can re-roll. Refused with no stains.
  - **One undo history:** taps on the sheet (Hunger, Health, Willpower, Humanity, stains, dots) are recorded by the
    store and become undo steps before the next command, so a tap no longer ends the history. Undo removes the
    undone receipt and shows a note ("Undid 4", "Undid tap: Hunger 3") instead of printing a receipt. A Willpower
    receipt names its roll ("re-roll of No.0001"). Loading or switching character still starts afresh. (1.05 moved
    this history into the character file; see 1.05 part A.)
  - `mend agg`, `rest agg` and `;` chaining: spec `docs/superpowers/specs/2026-12-01-mend-rest-agg-chaining-design.md`.
    `mend agg` (3 Rouse checks heal 1 aggravated Health) and `rest agg` (1 aggravated Willpower), neither taking a
    number; `;` chains commands, each part with its own receipt and undo step. The `help` list was tidied.
- **1.03, dice symbols and receipt focus:** spec
  `docs/superpowers/specs/2026-12-01-dice-symbols-receipt-focus-design.md`.
  - **Dice symbols** (More → Settings → "Toggle Dice Symbols", per device, off by default): receipt dice show the
    Dark Pack symbols traced into `public/dice-art/` (not MIT). Normal, Blood Surge, re-rolled and Rouse dice are
    black with white symbols; Hunger dice are off-white with red ones; failures are blank.
  - **Receipt focus:** one receipt open at a time; tap a one-line receipt to open it, tap the open heading to fold
    it; every new command opens its own. Up and Down stay with the command line.
- **1.02 (2026-11-30, live):** one squashed commit on `main`; its specs and plans are listed in
  `docs/superpowers/README.md`.
  - `willpower` (alias `wp`): 1 superficial Willpower to re-roll up to 3 normal dice, never Hunger dice; the highest
    failed ones by default (the lowest until 1.12), or picked by the numbers on the receipt (`willpower 2 4 6`). Refused as **Impaired** when
    every Willpower box is damaged, and once per roll. Replaces 1.01's `wp reroll`. `reroll` stays free.
  - `bloodsurge` (alias `bs`): a Rouse die, then dice by Blood Potency added to the next dice-pool roll, marked in the
    preview and on the receipt; safe through `undo`, `reroll` and `willpower`. Spec
    `docs/superpowers/specs/2026-11-30-blood-surge-design.md`. The preview now numbers the dice too.
  - `mend` (1–3 Rouse checks, each healing superficial Health by Blood Potency) and `rest` (superficial Willpower back
    by the higher of Composure or Resolve). Spec `docs/superpowers/specs/2026-11-30-mend-rest-design.md`.
  - Roll syntax: a pool in brackets with `diff N` and a `rouse` reminder outside, before or after
    (`(brawl + resolve) diff 2`, `diff 2 (cha + persuasion)`, `(dex + stealth) rouse`); bare pools still roll; the
    `r` roll prefix is gone. The help menu lists every command with its limits. Spec
    `docs/superpowers/specs/2026-11-30-roll-syntax-help-design.md`.
  - Aliases in one table (`ALIASES` in `src/lib/rules/command.ts`): `r` rouse, `rr` reroll, `u` undo,
    `wp` willpower, `bs` bloodsurge; Tab writes them out, and a single word completes to a command or trait name.
  - Tighter code: undo stack in its own module, the last roll belongs to one character, failed saves are shown on the
    receipt, pools stop at 30 dice, `xp` adds at most 100, the dice preview no longer announces every keystroke,
    one 760px breakpoint, dead code and unused owner details removed, import and export moved to `lib/storage`,
    folder guides (`AGENTS.md`) in `lib/sheet`, `lib/rules` and `components/neon`.
  - Docs: this file is the one task list; no self-hosting plans; superseded specs and plans removed.
- **1.01 (2026-11-29):** the lock (play values always editable and saved; dots, maximums, experience and clan only
  while unlocked, guarded in the store too); a Clan box on Story; `undo` and `reroll`; "Include roll history" on
  export; folding receipts (the side column folds away on wide screens); the official Dark Pack logo.
- **1.0 (2026-11-29):** YAML format core (reader, comment-preserving editor, re-import by `tracking.id`, template,
  newcomer guide, Python checker); Neon Nocturne app (five pages, command line, dice preview, receipts,
  import/export, old-data notice); PWA; glowing clan badge and rail logo traced from Paradox's official pack;
  dev-only clan preview; own repo and GitHub Pages deploy.

## Commands

Run from the repo root.

| What | Command |
| --- | --- |
| Dev site | `npm run dev` → http://localhost:3000 |
| Unit + component tests | `npm test` (watch: `npx vitest`) |
| Browser tests, all viewports | `npm run test:e2e` (one project: `npx playwright test --project=phone`) |
| Lint + types + unit + build | `npm run check` |
| Python checker tests | `cd python && python -m pytest -q` |
| Regenerate clan CSS | `npm run gen:clans` |

## Rules for every session

1. Execute the plan; don't re-brainstorm a decided topic.
2. Test first, watch it fail, then implement. Commit only when the owner asks or has approved a plan's execution.
3. Read `node_modules/next/dist/docs/` before touching Next code. The React Compiler is on: never mutate a ref or
   call a storage read during render.
4. Never copy anything from sanguinesheet.app or cdarkmoon; never put real character files in the repo; respect `docs/DARK-PACK-LEGAL-NOTES.md`.
