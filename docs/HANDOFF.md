# Kindred Keeper: handoff for a new agent

Updated 2026-11-29. Repo: github.com/vayalildanie/Kindred-Keeper (this folder is the root), branch `main`.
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
- `npm run check` green: 498 unit tests, lint, types, build. Playwright 55 pass, 5 skipped (desktop, Pixel 7,
  iPhone 14). Python checker 14 pass. CI: `.github/workflows/ci.yml` runs all of it on push and pull request.
- Done: YAML format and editor, five Neon pages, command line with dice preview, receipts, import/export, PWA,
  glowing clan badge and rail logo, dev-only "Preview clan" bar.
- Left: editing on Powers and Story, spending experience, Docker + Raspberry Pi deploy, deferred minor bugs
  (all in `docs/ROADMAP.md` "What is left").

## Carry-forward notes
- React Compiler: read-then-write refs; keep lists from storage in `useState` and refresh them explicitly.
- Editor refusals (a value in an unexpected shape) surface as `editError`; keep that path, don't swallow throws.
- No `storage` listener: edits in two tabs overwrite each other.
- Visual screenshot baselines are Windows-only; other systems need `--update-snapshots` once.

## Paradox material that would break the Dark Pack if monetised
Fine today (free, personal, non-commercial). Before any sale, ads, paid tier or paid hosting, replace:
- `public/clan-art/` — 32 SVGs traced from Paradox's official asset pack (not MIT; see its README).
- The Dark Pack notice and logo placeholder — `src/config/site.ts`, More page, `README.md`.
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
> Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md` first, then run `npm ci`,
> `npm run check` and `npm run test:e2e` to confirm a green start.
> Goal for this session: <pick from ROADMAP "What is left", e.g. editing disciplines and merits on the Powers page,
> spending experience on Advance, the Docker + Raspberry Pi deploy, or the deferred minor bugs>.
> Rules: work test-first; change the user's YAML only through `src/lib/sheet/edit.ts` so comments and layout
> survive; keep to the Dark Pack (own-words text only, the notice verbatim from `CREDITS.darkPack.text`, no
> rulebook prose, no art from wikis or other apps). `public/clan-art/` is Paradox art traced from their official
> pack: fine for this free project, but flag it, and the other items in `docs/DARK-PACK-LEGAL-NOTES.md`, before
> any monetisation. Commit only when I ask and never push without my go-ahead.
