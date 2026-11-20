# KindredKeeper: handoff for a new chat

Written 2026-11-13. Deadline 2026-11-24 (ship). Repo: `my_site/kindredkeeper/`, branch `main`, head `90eb2a3`, clean tree, **no remote, nothing pushed**.

**Update 2026-11-19:** `my_site/` is now one git repo, and this app's history was merged in under `kindredkeeper/`. Its remote is `origin` = github.com/vayalildanie/kindredkeeper, which is **private** and also holds `sanguinesheet.app/`, `Progeny/` and `PLANNING/`. See `../PLANNING/GIT-UPLOAD-PLAN.md` and `../PLANNING/TIMELINE.md`.

What this changes:
- Run git commands from anywhere in `my_site`. `git -C kindredkeeper …` still works.
- CI in `kindredkeeper/.github/` does not run until WP9 moves it to the root `.github/workflows/`.
- At WP10, the public repo is cut out with `git subtree split --prefix=kindredkeeper`.

## Product
A PWA character keeper for Vampire: The Masquerade (the data model, with Hunger, Humanity, stains, predator type and clans, looks like 5th Edition; confirm when adding rules). Goals: installable PWA tested on phone and desktop, the user's own details plugged in, self-hostable on a Raspberry Pi, Nocturne (shadcn) design, MIT licence, to be published at github.com/vayalildanie/kindredkeeper.

## Stack
- Next.js 16.4.6 (pinned), React 19.2, TypeScript strict, Tailwind v4, shadcn/ui on Base UI, Lucide. Read `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- Tests: Vitest + Testing Library (410 pass); Playwright projects desktop, phone (Pixel 7), phone-webkit (iPhone 14) (74 pass, 16 skipped). Visual baselines are win32 only; CI ignores them until linux baselines exist (WP9).
- Backend `backend/` (package `kindred_progeny`, uv, Pydantic 2, pytest 143 pass, ruff) is the **contract authority** for the Progeny document format. Current contract `progeny_1.0.2`, defined only in `schema/version.json`.
- Shared fixtures in `schema/fixtures/<case>/` (35 cases) must give byte-identical output from Python and TypeScript. `.gitattributes` has `schema/** -text` (autocrlf=true here).

## Done (WP1-7)
App shell, Nocturne look, import/export/backup, multi-character storage (`kk.*` localStorage keys), migrations 11 / 1.0.0 / 1.0.1 to 1.0.2, TS contract in `src/lib/progeny/`, hooks (`use-active-character`), Characters sheet. All 9 real Progeny files round-trip byte-equal.

## Next (on hold until the user says "start screens")
1. Screens plan: `docs/superpowers/plans/2026-11-10-kindredkeeper-screens.md` (WP8, 6 tasks).
2. Ship plan: `docs/superpowers/plans/2026-11-10-kindredkeeper-ship.md` (WP9-10). Its Task 7 publish step needs the user's explicit go-ahead.
3. New input from the user: add **VtM rules context** to the vision. Fold it into the spec before the screens plan so the screens (rolls, hunger dice, health/willpower, humanity, disciplines) follow real rules. Ask the user to paste or point to the rules material they want used.

## Carry-forward rules for screens
- Skill IDs are the stored keys (`"animal ken"` with a space; ruling R-D14). The plan text may say otherwise.
- Every edit goes through `clampToCapacity`; never store a doc the importer rejects.
- `setAt` creates missing parents as objects, so write lists whole.
- Import warnings must be reachable from the Characters menu (spec section 5, not done).
- No `storage` listener yet: cross-tab edits overwrite each other.
- Documents already stored over capacity stay unloadable.

## Standing constraints
- Never push, add a remote, or create the GitHub repo without explicit go-ahead.
- Real character files in `../Progeny/` never enter the repo; anonymised fixtures only. The user must read `schema/fixtures/` before the first push.
- Never copy cdarkmoon or sanguinesheet assets into kindredkeeper (`sanguinesheet.app/` is a private reference clone; never push it). Decide how docs mention them before WP10.
- Treat the user's email as private for external services. The site shows danielvayalil@yahoo.com publicly, by request.
- Commit trailer: `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## How the user works
Execution over re-planning. Pro/con tables in design docs. Keep moving. The previous chat acted as orchestrator using subagent-driven development: ledger at `.superpowers/sdd/<plan>/progress.md`, sonnet for implementers and reviewers, opus for hard tasks and the final review. Rulings (R-D1 to R-D18) from the data plan are in the archived ledger: `C:\Users\danie\AppData\Local\Temp\claude\bc4420f97dc784c4\581c48bf-21af-4033-ba22-51426ed89ab0\scratchpad\data-plan-ledger.md`.

## Starter prompt for the new chat
> Continue KindredKeeper in `my_site/kindredkeeper/`. Read `docs/HANDOFF.md` and `docs/ROADMAP.md`. I want to add Vampire: The Masquerade rules context to the vision first (I'll paste it), update the spec, then run the screens plan subagent-driven.
