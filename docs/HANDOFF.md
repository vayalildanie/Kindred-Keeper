# Kindred Keeper: handoff for a new agent

Updated 2026-12-08 (1.05 part A live since 2026-12-07; part B built on branch `v1.05-part-b`). Repo:
github.com/vayalildanie/Kindred-Keeper (this folder is the root), branch `main`.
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
- Version **1.04** (`app` in `src/lib/sheet/data/format.json`, exported as `APP_VERSION` from `src/config/site.ts`,
  shown on More), live since 2026-12-02. Everything is on `main`; the feature branches are merged and gone.
- Live at https://vayalildanie.github.io/Kindred-Keeper/; every push to `main` deploys after CI passes.
- Checked 2026-12-03 after the move: `npm run check` green (894 unit tests in 49 files, lint 0 errors, types, build);
  Playwright 79 pass, 5 skipped by design (viewport-specific tests and the Windows-only visual baseline on WebKit)
  across desktop, Pixel 7 and iPhone 14. CI: `.github/workflows/ci.yml` runs it all on push and pull request.
  On branch `v1.05-part-a` (2026-12-07): 956 unit tests in 53 files, Playwright 94 pass and 5 skipped, Python 30.
  On branch `v1.05-part-b` (2026-12-08): 1038 unit tests in 60 files, Playwright 105 pass and 5 skipped (the
  iPhone update-prompt test in `offline.spec.ts` is flaky: it failed once and passed 3 of 3 on a re-run), Python 31.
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
- **1.05 part A is built** (branch `v1.05-part-a`; spec `docs/superpowers/specs/2026-12-03-v1.05-design.md` part A,
  plan `docs/superpowers/plans/2026-12-07-v1.05-part-a.md`): character format 1.05 (`sheet: 1.05`; 1.04 files are
  refused); receipts saved in the character file (`receipts:`, 30 at most, each with its `changes`), so `undo`,
  `reroll`, `willpower` and a waiting Blood Surge work across a reload, an export and an import; three states:
  locked (play; the only state where commands run, and the one the app opens in), unlocked (editing: one `edit`
  receipt per stretch, a "Lock" line in place of the command line) and spending (one `spend` receipt; receipts put
  away, clan fixed, no import, export or delete); Include Receipts on More → Settings. Parts B and C of the spec
  (the unlocked Powers design, character creation) are still to come.
- **1.05 part B is built** (branch `v1.05-part-b`, not released; spec part B, plan
  `docs/superpowers/plans/2026-12-07-v1.05-part-b.md`): the power list bundled in `src/lib/powers/` (`npm run
  gen:powers` after editing `data/powers/powers.yaml`); a new Discipline dot asks for its power and a free rite;
  amalgams and prerequisites blocked while spending, marked while unlocked, and listed by a reminder at Lock; the
  `disciplines:` section rebuilt in a fixed layout on every power change (the owner's call, 2026-12-07); receipts
  hold whole lists, so one undo takes back a session's dots, picks and experience.
- Next: character creation, release 1.05 (part C; draft spec
  `docs/superpowers/specs/2026-11-30-character-creation-design.md`); everything else is under "Later".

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
> It is at version 1.04 and live at https://vayalildanie.github.io/Kindred-Keeper/ (pushes to `main` deploy after
> CI). Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md` first, then run
> `npm ci`, `npm run check` and `npm run test:e2e` to confirm a green start.
> Goal for this session: <pick from ROADMAP "Next", "Then" or "Later", e.g. the unlocked Powers design (choosing
> powers from `docs/DISCIPLINE-POWERS-CONTEXT.md`), the character-creation guide on Core, or Impaired penalties>.
> Saved characters are test data until 2.0: don't add migrations for old saves.
> Rules: work test-first; change the user's YAML only through `src/lib/sheet/edit.ts` so comments and layout
> survive; keep to the Dark Pack (own-words text, except the credited CC BY-SA wiki text in `data/powers/`; the notice verbatim from `CREDITS.darkPack.text`, no
> rulebook prose, no art from wikis or other apps). `public/clan-art/` is Paradox art traced from their official
> pack: fine for this free project, but flag it, and the other items in `docs/DARK-PACK-LEGAL-NOTES.md`, before
> any monetisation (that includes the official Dark Pack logo in `public/dark-pack/`). Keep the lock rule:
> play values (Hunger, damage, Humanity, stains) always editable, build values only while unlocked. Name the next
> release in commits and `APP_VERSION` (e.g. "Kindred-Keeper version 1.05"). Commit only when I ask and never
> push without my go-ahead, since a push to `main` publishes the site.
