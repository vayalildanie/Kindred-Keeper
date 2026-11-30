# Kindred Keeper: handoff for a new agent

Updated 2026-11-30 (version 1.01, live). Repo: github.com/vayalildanie/Kindred-Keeper (this folder is the root), branch `main`.
Split out with its full history from the owner's private workspace repo, which keeps the old inspiration
reference and real character files; neither belongs here.

## Product
A PWA character keeper for Vampire: The Masquerade 5th Edition. Each character is a hand-editable YAML file;
the app reads it, lets you tap to change tracked values (Hunger, Health, Willpower, Humanity, dots, XP) and
roll dice from a command line, and writes changes back into the same text without touching comments or layout.
Installable, offline, self-hostable. Free and non-commercial: MIT for the original code, Paradox material under
the Dark Pack.

## Read first
`AGENTS.md` (setup, code map, rules, a table of every context file), then `docs/ROADMAP.md` and
`docs/AGENT-CONTEXT.md`.

## State
- Version **1.01** (`APP_VERSION` in `src/config/site.ts`, shown on More).
- Live at https://vayalildanie.github.io/Kindred-Keeper/; every push to `main` deploys after CI passes.
- `npm run check` green: 536 unit tests, lint, types, build. Playwright 55 pass, 5 skipped (desktop, Pixel 7,
  iPhone 14). Python checker 14 pass. CI: `.github/workflows/ci.yml` runs all of it on push and pull request.
- Done: YAML format and editor, five Neon pages, command line with dice preview, receipts, import/export, PWA,
  glowing clan badge and rail logo, dev-only "Preview clan" bar. 1.01: lock keeps play values live, Story clan
  chooser, `undo` and `reroll` commands (`wp reroll` is the V5 Willpower re-roll), optional roll history on export,
  folding receipts (the side column folds away on wide screens), official Dark Pack logo.
- Left: editing on Powers and Story, spending experience, Docker + Raspberry Pi deploy, deferred minor bugs
  (all in `docs/ROADMAP.md` "What is left").

## Carry-forward notes
- React Compiler: read-then-write refs; keep lists from storage in `useState` and refresh them explicitly.
- Editor refusals (a value in an unexpected shape) surface as `editError`; keep that path, don't swallow throws.
- No `storage` listener: edits in two tabs overwrite each other.
- Lock rule (1.01): play values never lock; build values go through `build()` in `use-active-sheet.ts`, which
  ignores them while locked. A new editable value must pick one side.
- `undo`/`reroll` compare the sheet text with what the command left behind and stop if anything else changed it;
  keep that guard if you add new ways to edit.
- Visual screenshot baselines are Windows-only; other systems need `--update-snapshots` once.

## Paradox material that would break the Dark Pack if monetised
Fine today (free, personal, non-commercial). Before any sale, ads, paid tier or paid hosting, replace:
- `public/clan-art/` — 32 SVGs traced from Paradox's official asset pack (not MIT; see its README).
- The Dark Pack notice and logo — `src/config/site.ts`, `public/dark-pack/` (official logo), More page, `README.md`.
- Game names (clans, disciplines, merits, flaws) — `src/lib/sheet/data/rules.json`, `src/lib/sheet/names.ts`,
  `templates/character.yaml`, `docs/CHARACTER-FORMAT.md`.
- "Vampire: The Masquerade" wording — `src/app/layout.tsx`, `src/app/manifest.ts`, `README.md`.
Never add rulebook prose, art from wikis or other apps, or anything from sanguinesheet.app / cdarkmoon.
Details: `docs/DARK-PACK-LEGAL-NOTES.md`.

## Standing constraints
- Never push or change GitHub settings without the owner's explicit go-ahead; commit only when asked.
- Real character files never enter the repo; anonymised fixtures only.
- Treat the owner's email as private for external services. The site shows the feedback address publicly, by request.
- Commit trailer: `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## How the owner works
Execution over re-planning; plans run natively (one session implements, one fresh reviewer at the end) to save
credits. Keep moving; ask only for merges, pushes and other outward-facing steps.

## Hand-off prompt

> Continue **Kindred Keeper** (github.com/vayalildanie/Kindred-Keeper): a free, offline Next.js 16 PWA that keeps
> Vampire: The Masquerade 5th Edition characters as hand-editable YAML files, with a Neon Nocturne look.
> It is at version 1.01 and live at https://vayalildanie.github.io/Kindred-Keeper/ (pushes to `main` deploy after
> CI). Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md` first, then run
> `npm ci`, `npm run check` and `npm run test:e2e` to confirm a green start.
> Goal for this session: <pick from ROADMAP "What is left", e.g. editing disciplines and merits on the Powers page,
> spending experience on Advance, the Docker + Raspberry Pi deploy, or the deferred minor bugs>.
> Rules: work test-first; change the user's YAML only through `src/lib/sheet/edit.ts` so comments and layout
> survive; keep to the Dark Pack (own-words text only, the notice verbatim from `CREDITS.darkPack.text`, no
> rulebook prose, no art from wikis or other apps). `public/clan-art/` is Paradox art traced from their official
> pack: fine for this free project, but flag it, and the other items in `docs/DARK-PACK-LEGAL-NOTES.md`, before
> any monetisation (that includes the official Dark Pack logo in `public/dark-pack/`). Keep the 1.01 lock rule:
> play values (Hunger, damage, Humanity, stains) always editable, build values only while unlocked. Name the next
> release in commits and `APP_VERSION` (e.g. "Kindred-Keeper version 1.02"). Commit only when I ask and never
> push without my go-ahead, since a push to `main` publishes the site.
