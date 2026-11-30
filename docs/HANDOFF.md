# KindredKeeper: handoff for a new chat

Updated 2026-11-29. Repo: `my_site/` (one private git repo; this app lives under `kindredkeeper/`), branch `main`,
remote `origin` = github.com/vayalildanie/kindredkeeper (private). Local `main` is ahead of `origin/main`;
**nothing pushed**.

## Product
A PWA character keeper for Vampire: The Masquerade 5th Edition. Each character is a hand-editable YAML file;
the app reads it, lets you tap to change tracked values (Hunger, Health, Willpower, Humanity, dots, XP) and
roll dice from a command line, and writes changes back into the same text without touching comments or layout.
Installable, offline, self-hostable on a Raspberry Pi, MIT licence, Dark Pack compliant.

## Read first
1. `docs/CHARACTER-FORMAT.md` and `templates/character.yaml`: the file format.
2. `docs/AGENT-CONTEXT.md`: architecture, rules, decisions, deferred items.
3. `docs/ROADMAP.md`: what is done and what is left.

## Stack
- Next.js 16.4.6 (pinned), React 19.2 with the React Compiler, TypeScript strict, Tailwind v4, `yaml` 2.9.
  Read `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- Tests: Vitest + Testing Library (489 pass); Playwright desktop, phone (Pixel 7), phone-webkit (iPhone 14)
  (55 pass, 5 skipped). Visual baselines are win32 only.
- `python/kk_sheet/` (ruamel.yaml, pytest 14 pass) reads the same files; `schema/sheet-fixtures/` (13 cases) must
  give the same result in Python and TypeScript. `.gitattributes` has `schema/sheet-fixtures/** -text`.

## Code map
- `src/lib/sheet/`: YAML → `Sheet` reader (`read*.ts`), comment-preserving editor (`edit.ts`), import matching.
- `src/lib/rules/`: dice, command parsing (`command.ts`), command execution (`run-command.ts`).
- `src/lib/storage/sheets.ts`: localStorage. `src/lib/character/use-active-sheet.ts`: the hook screens use.
- `src/components/neon/`: shell, command bar, dice preview, receipts, the five pages.
- `src/app/neon.css`, `src/lib/clans.ts`: look and clan colours. `scripts/sw.template.js`: service worker.

## Carry-forward notes
- React Compiler: read-then-write refs; keep lists from storage in `useState` and refresh them explicitly.
- Editor refusals (a value in an unexpected shape) surface as `editError`; keep that path, don't swallow throws.
- No `storage` listener: edits in two tabs overwrite each other.

## Standing constraints
- Never push, add a remote, or create the public repo without the owner's explicit go-ahead.
- Real character files in `../Progeny/` never enter the repo; anonymised fixtures only.
- Never copy cdarkmoon or sanguinesheet assets into kindredkeeper.
- Dark Pack: own-words text only; the notice is `CREDITS.darkPack.text`, verbatim.
- Treat the owner's email as private for external services. The site shows the feedback address publicly, by request.
- Commit only when asked; trailer `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## How the owner works
Execution over re-planning; plans run natively (one session implements, one fresh reviewer at the end) to save
credits. Keep moving; ask only for merges, pushes and other outward-facing steps.
