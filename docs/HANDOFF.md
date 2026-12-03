# Kindred Keeper: handoff for a new agent

Updated 2026-12-01 (version 1.03). Repo: github.com/vayalildanie/Kindred-Keeper (this folder is the root), branch `main`.
Split out with its full history from the owner's private workspace repo, which keeps the old inspiration
reference and real character files; neither belongs here.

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
- Version **1.03** (`APP_VERSION` in `src/config/site.ts`, shown on More), 2026-12-01.
- Live at https://vayalildanie.github.io/Kindred-Keeper/; every push to `main` deploys after CI passes.
- `npm run check` green: 689 unit tests, lint, types, build. Playwright 55 pass, 5 skipped (desktop, Pixel 7,
  iPhone 14). Python checker 14 pass. CI: `.github/workflows/ci.yml` runs all of it on push and pull request.
- Done: YAML format and editor, five Neon pages, command line with dice preview, receipts, import/export, PWA,
  glowing clan badge and rail logo, dev-only "Preview clan" bar. 1.01: lock keeps play values live, Story clan
  chooser, `undo` and `reroll` commands, optional roll history on export, folding receipts, official Dark Pack logo.
  1.02: `willpower` (alias `wp`) is the V5 Willpower re-roll; `bloodsurge` (`bs`) adds dice to the next roll; `mend` and `rest` recover damage; bracketed rolls with `diff N` and a Rouse reminder; aliases `r`, `rr`, `u`; undo stack in
  `src/components/neon/undo-stack.ts`; folder guides (`AGENTS.md`) in `lib/sheet`, `lib/rules`, `components/neon`.
- Unreleased on `feat/format-1.04` (cut from `feat/powers-stage1`): release 1.04. Character format 1.04 (`sheet: 1.04`,
  all 12 Disciplines with `dots:`, refusals, leveled rituals; old saved characters get a download-then-remove
  notice) plus Powers stage 1 (clan card, powers by level, out-of-clan reminder, Discipline dots while unlocked).
- 1.03: the Dice Symbols setting (More → Settings); one receipt open (tap to open another); one undo history
  that includes taps (`taps` in `use-active-sheet.ts`, taken in by `use-roll-log.ts`); `mend agg`, `rest agg`,
  `remorse`, `;` to chain commands, a tidied `help`. See `docs/ROADMAP.md` "Done".
- Unreleased on `feat/powers-locked-view`: the Powers locked view (every Discipline, neon symbols, folding rows,
  the Locked chip, a first dot from a row while unlocked).
- Unreleased on `feat/xp-spending`: spending experience. A "Spend experience" switch on Advance; while on, the
  store's `build()` charges every raise by the V5 table in the same tap (`src/lib/rules/xp.ts`), so one undo takes
  back both; Advance lists the session and the trait-cost table; a "Spending XP · N left" chip on every page; Blood
  Potency − / + on Powers. Test character: `templates/examples/dracula-xp-test.yaml`.
- The power list lives in `docs/DISCIPLINE-POWERS-CONTEXT.md` (Discipline Powers Context Doc): 320 powers, rituals,
  ceremonies and formulae under the 12 Disciplines, each with level, cost, an own-words effect, its book (no pages,
  by the owner's choice) and whether the owner has checked it (98 so far). 22 entries from books the owner left out
  (Tattered Facade, Trails of Ash and Bone, Forbidden Religions, Let the Streets Run Red, and others not in an
  approved book) are listed at its end. Costs and effects come from fan data and are unchecked. Draw on it for
  anything that lists or picks powers, and keep it updated.
- Next: the unlocked Powers design (`docs/ROADMAP.md` "Next"), then character creation, release 1.05 (draft spec `docs/superpowers/specs/2026-11-30-character-creation-design.md`); everything
  else is under "Later" in `docs/ROADMAP.md`.

## Carry-forward notes
- React Compiler: read-then-write refs; keep lists from storage in `useState` and refresh them explicitly.
- Editor refusals (a value in an unexpected shape) surface as `editError`; keep that path, don't swallow throws.
- No `storage` listener: edits in two tabs overwrite each other.
- Lock rule (1.01): play values never lock; build values go through `build()` in `use-active-sheet.ts`, which
  ignores them while locked. A new editable value must pick one side.
- Spending: a new build editor is charged with no extra work, as long as its change goes through `build()` and its
  trait is priced in `priceChanges` (`src/lib/rules/xp.ts`). Specialties, advantages and rites are priced already.
  The session (`spending` in the store) is never saved; a lock, a character switch or a reload ends it.
- The last roll and a waiting Blood Surge belong to one character: `willpower` never spends another character's
  Willpower, and a surge never follows you to another character.
- Every command that changes the sheet or the roll state goes through the undo stack (`undo-stack.ts`); each step
  records the text, last roll and waiting surge before it. New commands need tests for undo, reroll, lock and a
  character switch.
- Side sessions must work on their own branch or worktree: on 2026-11-30 a side session committed onto the branch
  the main session had checked out, right after a squash.
- `undo`/`reroll` compare the sheet text with what the command left behind and stop if anything else changed it;
  keep that guard if you add new ways to edit.
- Visual screenshot baselines are Windows-only; other systems need `--update-snapshots` once.

## Paradox material that would break the Dark Pack if monetised
Fine today (free, personal, non-commercial). Before any sale, ads, paid tier or paid hosting, replace:
- `public/clan-art/` — 32 SVGs traced from Paradox's official asset pack (not MIT; see its README).
- `public/dice-art/` — 4 dice-symbol SVGs traced from the same pack (not MIT; see its README).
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
> It is at version 1.03 and live at https://vayalildanie.github.io/Kindred-Keeper/ (pushes to `main` deploy after
> CI). Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md` first, then run
> `npm ci`, `npm run check` and `npm run test:e2e` to confirm a green start.
> Goal for this session: <pick from ROADMAP "Now" or "Later", e.g. the character-creation guide on Core,
> editing disciplines and merits on the Powers page, or spending experience on Advance>.
> Rules: work test-first; change the user's YAML only through `src/lib/sheet/edit.ts` so comments and layout
> survive; keep to the Dark Pack (own-words text only, the notice verbatim from `CREDITS.darkPack.text`, no
> rulebook prose, no art from wikis or other apps). `public/clan-art/` is Paradox art traced from their official
> pack: fine for this free project, but flag it, and the other items in `docs/DARK-PACK-LEGAL-NOTES.md`, before
> any monetisation (that includes the official Dark Pack logo in `public/dark-pack/`). Keep the lock rule:
> play values (Hunger, damage, Humanity, stains) always editable, build values only while unlocked. Name the next
> release in commits and `APP_VERSION` (e.g. "Kindred-Keeper version 1.04"). Commit only when I ask and never
> push without my go-ahead, since a push to `main` publishes the site.
