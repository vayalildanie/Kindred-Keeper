# Kindred Keeper: handoff for a new agent

Updated 2026-12-28 (1.14 live on `main`; its patch too). Repo:
github.com/vayalildanie/Kindred-Keeper (this folder is the root).
Split out with its full history from the owner's private workspace repo, which keeps the old inspiration
reference, research reports and real character files; none of them belongs here. On 2026-12-03 the working copy
moved from `Documents/kindredKeeper/Kindred-Keeper/` to `Documents/Kindred-Keeper/`; the old workspace (with
`reports/` and `my_site/`) stayed at `Documents/kindredKeeper/`. No tracked file depends on the old path.

## Product
A PWA character keeper for Vampire: The Masquerade 5th Edition. Each character is a hand-editable YAML file;
the app reads it, lets you tap to change tracked values (Hunger, Health, Willpower, Humanity, dots, XP) and
roll dice from a command line, and writes changes back into the same text without touching comments or layout.
Installable and offline, hosted on GitHub Pages. Free and non-commercial: MIT for the original code, Paradox material under
the Dark Pack.

## Read first
`AGENTS.md` (setup, code map, rules, a table of every context file), then `docs/ROADMAP.md` and
`docs/AGENT-CONTEXT.md`.

## State
- Live version **1.14** (`app` in `src/lib/sheet/data/format.json`, `min: "1.05"`, exported as
  `APP_VERSION` from `src/config/site.ts`, shown on More).
- **2.0 is being built** on the local branch `v2.0-file-notes`; nothing of it is live. Built: the testing
  strategy, a fix for `undo` losing superficial damage (still in live 1.14), and the file notes with format 2.0. `docs/ROADMAP.md`, "Version 2.0", has what is left.
- Live at https://vayalildanie.github.io/Kindred-Keeper/; every push to `main` deploys after CI passes.
- Checked 2026-12-29 for 2.0 on its branch: 106 Vitest files / 2,284 tests, lint 0 errors, types, the root and the Pages builds; Playwright
  194 passed, 46 skipped by design; Python 48 passed; `test:deep` passed; `test:breaks` 40 of 43 noticed, the other 3 invisible.
- Checked 2026-12-28 for the v1.14 patch: 89 Vitest files / 1,845 tests, lint 0 errors, types, the root and the Pages builds; Playwright
  185 passed, 46 skipped by design; Python 37 passed.
- Checked 2026-12-28 for v1.14: 88 Vitest files / 1,792 tests, lint 0 errors, types, the root and the Pages builds;
  Playwright 182 passed, 46 skipped by design; Python 37 passed. Run the browser projects one after the other with nothing
  beside them: side by side, WebKit clicks timed out on a machine short of memory.
- Checked 2026-12-27 for v1.13: 84 Vitest files / 1,640 tests, lint 0 errors, types, the root and the Pages builds;
  Playwright 170 passed, 46 skipped by design; Python 34 passed. GitHub's Linux fonts are a little narrower than
  Windows', so give a small button a set `min-width` (the pop-up's ✕ was 43px there and stopped the first deploy).
- Checked 2026-12-25 for v1.12: 78 Vitest files / 1,403 tests, lint 0 errors, types, the root and the Pages builds;
  Playwright 160 passed, 44 skipped by design (run at most two workers per browser side by side: nine browsers at once
  timed out on a six-core machine); Python 33 passed.
- Checked 2026-12-24 for v1.11: 73 Vitest files / 1,253 tests, lint 0 errors, types, the root and the Pages builds;
  Playwright 156 passed, 42 skipped by design; Python 33 passed.
- Checked 2026-12-22 for v1.10: 73 Vitest files / 1,228 tests, lint 0 errors, types, the root and the Pages builds;
  Playwright 154 passed, 38 skipped by design; Python 33 passed.
- Checked 2026-12-10 for v1.09: `npm run check` green (70 Vitest files / 1,208 tests, lint 0 errors, types, build);
  Playwright across desktop, Pixel 7 and iPhone 14 green (132 passed, 9 skipped by design); Python 33 passed. CI: `.github/workflows/ci.yml` runs it all on push and pull request.
- **Saved characters are test data until 2.0** (owner, 2026-12-03). A format change may remove characters saved by an
  older version after a notice that offers a download; keep that behaviour and don't write migrations before 2.0.
  Import and export are YAML only; JSON is out of the plan: no JSON import, export or notice (the pre-YAML notice was removed 2026-12-03; old `kk.doc.*` keys are simply ignored).
- Done before 1.04: YAML format and editor, five Neon pages, command line with dice preview, receipts,
  import/export, PWA, clan badge and rail logo, dev-only "Preview clan" bar (1.0); the lock, `undo`, `reroll`,
  folding receipts (1.01); `willpower`, `bloodsurge`, `mend`, `rest`, bracketed rolls, aliases (1.02); dice symbols,
  one receipt open, one undo history including taps, `mend agg`, `rest agg`, `remorse`, `;` chaining (1.03).
- **1.04, mostly the Powers tab:** character format 1.04 (`sheet: 1.04`, all 12 Disciplines with `dots:`, refusals
  that name the fix, leveled rituals, ceremonies and formulae, download-then-remove notice for older saves); Powers
  stage 1 (clan card, powers by level, out-of-clan note, Discipline dots while unlocked); the Powers locked view
  (every Discipline, neon Dark Pack symbols, folding "Not learned yet" rows, the Locked chip, a first dot from a row);
  spending experience (Advance's switch; the store's `build()` charges every raise by `priceChanges` in
  `src/lib/rules/xp.ts`, so one undo takes back both; the session's purchases and cost table; the "Spending XP · N
  left" chip; Blood Potency − / + on Powers). Test character: `templates/examples/dracula-xp-test.yaml`.
- **The power list** is `data/powers/powers.yaml` (CC BY-SA 3.0, its own README; rules and notes in
  `docs/DISCIPLINE-POWERS-CONTEXT.md`): rebuilt 2026-12-03 from the Paradox VTM wiki, moved to YAML 2026-12-06: 293 powers, rituals, ceremonies and formulae from approved books (119 more marked `approved_book: false`),
  each entry with all 17 of the wiki's columns (effect, activation cost, amalgam, prerequisite, origin, resonance,
  duration, dice pool, opposing pool, notes, the book without page, Errata) plus the owner's check (97). The Effect and
  Additional Notes are the wiki's wording (CC BY-SA 3.0); the app may show them as written, with credit; costs and pools are unchecked
  against the books. The owner is polishing it before the
  Powers design uses it; draw on it for anything that lists or picks powers, and keep it updated.
- **Left from 1.03:** Impaired dice penalties (Core shows the tag; no roll loses dice yet) and optional aliases for
  `mend` and `rest`. Everything else from 1.03 shipped.
- **1.05 part A is live** (2026-12-07; spec `docs/superpowers/specs/2026-12-03-v1.05-design.md` part A,
  plan `docs/superpowers/plans/2026-12-07-v1.05-part-a.md`): character format 1.05 (`sheet: 1.05`; 1.04 files are
  refused); receipts saved in the character file (`receipts:`, 30 at most, each with its `changes`), so `undo`,
  `reroll`, `willpower` and a waiting Blood Surge work across a reload, an export and an import; three states:
  locked (play; the only state where commands run, and the one the app opens in), unlocked (editing: one `edit`
  receipt per stretch, a "Lock" line in place of the command line) and spending (one `spend` receipt; receipts put
  away, clan fixed, no import, export or delete); Include Receipts on More → Settings.
- **1.05 part B is live** (2026-12-08; spec part B, plan
  `docs/superpowers/plans/2026-12-07-v1.05-part-b.md`): the power list bundled in `src/lib/powers/` (`npm run
  gen:powers` after editing `data/powers/powers.yaml`); a new Discipline dot asks for its power and a free rite;
  amalgams and prerequisites blocked while spending, marked while unlocked, and listed by a reminder at Lock; the
  `disciplines:` section rebuilt in a fixed layout on every power change (the owner's call, 2026-12-07); receipts
  hold whole lists, so one undo takes back a session's dots, picks and experience.
- **1.06 is live** (2026-12-08; plan `docs/superpowers/plans/2026-12-08-v1.06-ui-polish.md`): empty-receipt Normal &
  Hunger dice key adapting to Dice Symbols; desktop floating hover tooltips on Powers (non-resizing, edge-clamped)
  with mobile inline tap-to-open preserved; `PowerCard` notes folded into `effect` in parentheses; `"From your file"`
  badge removed from Powers; `docs/skill-specialties.yaml` added for Craft, Academics, Science, and Performance.
  `sheet: 1.05` files remain valid (`min: "1.05"`).
- **1.07** (2026-12-09; spec `docs/superpowers/specs/2026-12-09-v1.07-roll-syntax-design.md`, plan
  `docs/superpowers/plans/2026-12-09-v1.07-roll-syntax.md`): strict parenthesized comma roll syntax `(dex, stealth)`
  with `+`-separated modifiers outside `)` (`specialty`, `bs`, `diff N`, `rouse`); single-source alias table
  (`src/lib/rules/aliases.ts`) with live skill auto-expansion on `,`, `)`, and space (`inti`, `perf`, `pers`, `stre`
  4-letter prefixes; attributes stay 3 letters; Disciplines never auto-complete); `CommandBar` auto-pairing `(` → `()`
  with live preview even without `diff` plus **Blood Surge** and **Redo** chips; atomic inline `(pool) bs` rolling the
  Blood Surge Rouse check + surged pool in one combined receipt; `redo` (`redoReceipt` + per-character stack in
  `useRollLog`) restoring exact undone dice without re-rolling; Core **Aliases** card and More **Command Key** card.
  `sheet: 1.05` and `sheet: 1.06` files remain valid (`min: "1.05"`).
- **1.08** (2026-12-09; spec `docs/superpowers/specs/2026-12-09-v1.08-command-key-chips-design.md`, plan
  `docs/superpowers/plans/2026-12-09-v1.08-command-key-chips.md`): extended More's **Command Key** to eight boxes
  (adding **Hunger**, **Humanity**, **Earning XP** with `help`, and **Healing Damage** last), regrouped the quick
  chips (`Rouse`, `Blood Surge`, `Willpower` lit + `(dex, stealth)`, `(int, investigation)`, `(cha, persuasion)`,
  `chip-gap` spacer, lowercase `reroll`, `undo`, `redo`, `clear`, `help`), and removed the `heal` command (use `mend`,
  `rest`, or tap Core's damage boxes; old saved `heal` receipts still undo). `sheet: 1.05`–`1.08` files all open
  (`min: "1.05"`).
- **1.09** (2026-12-14; plan `docs/superpowers/plans/2026-12-14-v1.09-layout-margins.md`): one `--gutter` (`36px`, `20px`
  on phones), centred `--main-max: 1100px` on `.main` across every page, and 25% smaller font scale (`10.5px` floor); `.traits` container (`40rem`) makes Core's
  trait columns 3 or 1 (never 2); neon-outline icon (`assets/logo/kindred-mark.png`, `scripts/icon-render.mjs`,
  `npm run icons`). `sheet: 1.05`–`1.09` files all open (`min: "1.05"`).
- **1.10** (2026-12-22; spec `docs/superpowers/specs/2026-12-22-v1.10-compact-frame-design.md`, plan
  `docs/superpowers/plans/2026-12-22-v1.10-compact-frame.md`, approved look `docs/mockups/v1.10-look.html`): folding left column
  (`use-rail-open.ts`, `kk.rail`), the centre capped at its 1280 look (`--main-max: 718px`), control sizes as `--h-*`
  variables (smaller with a mouse, 1.09 sizes on touch), 20px page icons, 22px clan letters, the tab icon linked under
  the Pages path (a build without the link fails), refreshed legal notes. `sheet: 1.05`–`1.10` files all open.
- **1.11** (2026-12-24, live; spec `docs/superpowers/specs/2026-12-24-v1.11-diff-chip-clan-names-design.md`, plan
  `docs/superpowers/plans/2026-12-24-v1.11-diff-chip-clan-names.md`, approved look `docs/mockups/v1.11-look.html`): the Diff chip and the
  new chip order, clan names at 28px letters that shrink instead of hiding, readable lit chips on hover.
  `sheet: 1.05`–`1.11` files all open. The rooms, shared commands and Google login research
  (`docs/superpowers/specs/2026-12-24-connectivity-rooms-research.md`) is a document only: don't build it without the owner's go-ahead.
- **1.12** (2026-12-25, live; spec `docs/superpowers/specs/2026-12-24-v1.12-odds-willpower-notes-design.md`, plan
  `docs/superpowers/plans/2026-12-24-v1.12-odds-willpower-notes.md`, approved look `docs/mockups/v1.12-look.html`): exact odds out of 100
  for rolls with a `diff` (`odds.ts`; "Calculate the odds" in Settings, `kk.odds`), a Willpower preview and a chip that writes the
  suggested dice (`willpower.ts`; highest failed first), Tab and Diff finishing a half-typed `di`, an × that clears the line, Notes
  that keep every blank line and grow to 15 lines. `sheet: 1.05`–`1.12` files all open.
- **1.13** (2026-12-27, live; spec `docs/superpowers/specs/2026-12-27-v1.13-specialties-convictions-design.md`, plan
  `docs/superpowers/plans/2026-12-27-v1.13-specialties-convictions.md`, approved look `docs/mockups/v1.13-look.html`): specialties by a
  double-click or a hold on Core (`use-press.ts`, `specialty-picker.tsx`; ordinary editing only, free), suggestions from the owner's
  `docs/skill-specialties.yaml` (`npm run gen:specialties` after a change; a test fails when they differ), maximums fixed while
  locked, Convictions & Touchstones and advantages and flaws added on Story (`list-edits.ts`, `advantage-edits.ts`), `from: play` on
  anything added while spending. `sheet: 1.05`–`1.13` files all open. A real iPhone hold is still to be tried by the owner.
- **1.14** (2026-12-28, live; spec `docs/superpowers/specs/2026-12-28-v1.14-generation-dots-limits-design.md`, plan
  `docs/superpowers/plans/2026-12-28-v1.14-generation-dots-limits.md`, approved look `docs/mockups/v1.14-look.html`): Blood Potency ranges by
  generation (`limits.ts`, both readers), a Generation card on Powers (`generation-card.tsx`), Disciplines tapped into a roll
  (`disciplineRollName`), advantages and flaws renamed and re-dotted in place, 1 to 6 (`editAdvantage`, `advantage-editor.tsx`),
  specialty limits and prices (`nextSpecialtyCost`), folding reference cards (`use-fold.ts`), the predator description beside its
  name, and `templates/examples/danny-v.yaml`. `sheet: 1.05`–`1.14` files all open.
- **1.14 patch** (2026-12-28, live; spec `docs/superpowers/specs/2026-12-28-v1.14-patch-design.md`, plan
  `docs/superpowers/plans/2026-12-28-v1.14-patch.md`): advantages add and flaws subtract in a roll, by tap on Story or by name (`advantageRollName`,
  `resolvePoolTrait`), Common Disciplines with the predator type's own line, Trait costs fold (`kk.traitCosts`), shorter wording, and
  `writePath` can be told which of two like-spelled entries to change. `sheet:` stays 1.14.
- After 1.14: move the site to `kindred-keeper.dev` with automatic updates (own design first; see `docs/ROADMAP.md`).
- Next: see `docs/ROADMAP.md` (character creation is tabled).

## Carry-forward notes
- React Compiler: read-then-write refs; keep lists from storage in `useState` and refresh them explicitly.
- Editor refusals (a value in an unexpected shape) surface as `editError`; keep that path, don't swallow throws.
- No `storage` listener: edits in two tabs overwrite each other.
- Lint shows 4 warnings, all in `docs/mockups/src/engine.js` (the old design mock-ups); no errors.
- Lock rule (1.01): play values never lock; build values go through `build()` in `use-active-sheet.ts`, which
  ignores them while locked. A new editable value must pick one side.
- Spending: a new build editor is charged with no extra work, as long as its change goes through `build()` and its
  trait is priced in `priceChanges` (`src/lib/rules/xp.ts`). Specialties, advantages and rites are priced already.
  Since 1.05 the session is an open `spend` receipt in the file; a lock, the switch or a character switch closes
  it, and a reload resumes it (unlocked).
- Since 1.05 the last roll and a waiting Blood Surge are read from the character's own receipts, so they always
  belong to that character.
- Every command that changes the sheet writes its receipt, with `changes` from `diffSheets`
  (`src/lib/sheet/changes.ts`), in the same text as the change (`use-roll-log.ts`). Every change made in the store
  is recorded by `recorded()` in `use-active-sheet.ts` (a tap, or the open edit or spend receipt). New commands and
  new editors need tests for undo, reroll, lock and a character switch.
- Side sessions must work on their own branch or worktree: on 2026-11-30 a side session committed onto the branch
  the main session had checked out, right after a squash.
- `undo` (`undoLast` in `src/lib/sheet/changes.ts`) checks that every value in the newest receipt's `changes` still
  reads its "after" value, and stops with a message naming the first one that doesn't; keep that guard if you add
  new ways to edit.
- "1.10" must stay a quoted string in `format.json`, and `sheet: 1.10` must never be saved as `1.1` (it reads as 1.01).
- Notes are the hardest value to write: `writeTopScalar` in `edit.ts` handles blank lines at the end, before the next section
  and under indented comments. Change it only with the "setNotes keeps every blank line" tests in `edit.test.ts` beside you.
- Visual screenshot baselines are Windows-only; other systems need `--update-snapshots` once.

## Paradox material that would break the Dark Pack if monetised
Fine today (free, personal, non-commercial). Before any sale, ads, paid tier or paid hosting, replace:
- `public/clan-art/` — 32 SVGs traced from Paradox's official asset pack (not MIT; see its README).
- `public/dice-art/` — 4 dice-symbol SVGs traced from the same pack (not MIT; see its README).
- `public/discipline-art/` — 12 Discipline-symbol SVGs traced from the same pack (not MIT; see its README).
- The Dark Pack notice and logo — `src/config/site.ts`, `public/dark-pack/` (official logo), More page, `README.md`.
- Game names (clans, disciplines, merits, flaws) — `src/lib/sheet/data/rules.json`, `src/lib/sheet/names.ts`,
  `templates/character.yaml`, `docs/CHARACTER-FORMAT.md`.
- "Vampire: The Masquerade" wording — `src/app/layout.tsx`, `src/app/manifest.ts`, `README.md`.
Never add rulebook prose, art from wikis or other apps, or anything from sanguinesheet.app / cdarkmoon.
Details: `docs/DARK-PACK-LEGAL-NOTES.md`.

## Standing constraints
- Never push or change GitHub settings without the owner's explicit go-ahead; commit only when asked.
- Real character files never enter the repo; anonymised fixtures only.
- Treat the owner's email as private for external services. No contact address is shown on the site (removed in 1.02).
- Commit trailer: `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## How the owner works
Execution over re-planning; plans run natively (one session implements, one fresh reviewer at the end) to save
credits. Keep moving; ask only for merges, pushes and other outward-facing steps.

## Hand-off prompt

> Continue **Kindred Keeper** (github.com/vayalildanie/Kindred-Keeper): a free, offline Next.js 16 PWA that keeps
> Vampire: The Masquerade 5th Edition characters as hand-editable YAML files, with a Neon Nocturne look.
> It is at version 1.14 (2.0 is built on the branch `v2.0-file-notes` and waits for the domain move) and live at https://vayalildanie.github.io/Kindred-Keeper/ (pushes to `main` deploy after
> CI). Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md` first, then run
> `npm ci`, `npm run check` and `npm run test:e2e` to confirm a green start.
> Goal for this session: <pick from ROADMAP "Next" or "Later", e.g. Skill Specialties / Story editors, or Impaired penalties>.
> Saved characters are test data until 2.0: don't add migrations for old saves.
> Rules: work test-first; change the user's YAML only through `src/lib/sheet/edit.ts` so comments and layout
> survive; keep to the Dark Pack (own-words text, except the credited CC BY-SA wiki text in `data/powers/`; the notice verbatim from `CREDITS.darkPack.text`, no
> rulebook prose, no art from wikis or other apps). `public/clan-art/` is Paradox art traced from their official
> pack: fine for this free project, but flag it, and the other items in `docs/DARK-PACK-LEGAL-NOTES.md`, before
> any monetisation (that includes the official Dark Pack logo in `public/dark-pack/`). Keep the lock rule:
> play values (Hunger, damage, Humanity, stains) always editable, build values only while unlocked. Name the next
> release in commits and `APP_VERSION` (e.g. "Kindred-Keeper version 1.14"). Commit only when I ask and never
> push without my go-ahead, since a push to `main` publishes the site.
