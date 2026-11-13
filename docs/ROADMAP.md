# KindredKeeper.app — 2-week roadmap (2026-11-10 → 2026-11-24)

Orchestrated from one session. Each work package (WP) has its own plan under
`docs/superpowers/plans/` and lands as small commits; every commit leaves `npm run check`
and both test suites green.

## Decisions (2026-11-10)

| Decision | Choice |
| --- | --- |
| Where the product lives | **New folder `my_site/kindredkeeper/`, fresh git history**, pushed to `github.com/vayalildanie/kindredkeeper`. `sanguinesheet.app/` stays local and private as a reference; its history holds cdarkmoon's copied CSS, seals and copy and must never be pushed. |
| Look | **Nocturne** (canvas: https://claude.ai/artifact/NY6425tVCmGYmZ54ahcNQ5): shadcn/ui dark cards, Cormorant Garamond headings, Inter body, segmented-bar pips, hatched/filled health boxes, blood-drop Hunger, tile dice tray, top tabs on desktop, bottom tab bar on phones. Clan accent colours carried over as hex values. |
| UI building blocks | shadcn/ui (Base UI), Tailwind v4, Lucide icons, `next/font/google`. Nothing from `sanguinesheet.app/public` or `sanguine.css`. |
| What is reused | Rules logic (dice, ratings, vitals) rewritten test-first from `sanguinesheet.app/src/components/sites/sanguinesheet/logic.ts`; the Python Progeny backend copied whole with its 57 tests; the 1.0.2 contract design (`docs/superpowers/specs/2026-11-05-kindredkeeper-document-design.md`) re-targeted at the new repo. |
| Not reused | The geometry-fingerprint baseline (it pins the old look), `sanguine.css`, clan seal PNGs, icons, the old `Sheet` model. |
| Storage | Browser only (localStorage), one `progeny_1.0.2` document per character. Old KindredKeeper backups (`app: "sanguine"`) import through a converter. |
| PWA | Installable, offline after first load, update prompt. Service worker via Serwist (named in `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md`) unless its Next 16 example fails, then a hand-written `public/sw.js`. |
| Hosting | Raspberry Pi, Docker `linux/arm64`, HTTPS in front (required for service workers). |

## Test-driven UI method (applies to every UI task)

Each component or screen is built **outside-in, red → green → refactor**, on two layers:

1. **Behaviour (Vitest + Testing Library, jsdom).** Write the failing test first: what the
   user clicks and what changes, accessible names (`getByRole`), disabled-in-Play-mode.
   Randomness is injected (`rng` parameter), so dice tests are exact.
2. **Layout (Playwright, three projects).** `desktop` Chromium 1280×800, `phone` Chromium
   Pixel 7, `phone-webkit` iPhone 14. Each screen gets a spec that asserts **layout
   invariants**, not pixels, so the UI stays free to change:
   - no horizontal scroll (`scrollWidth <= clientWidth`);
   - every button/link ≥ 44×44 px on phones; every pip hit area ≥ 24×24 px (WCAG 2.2 2.5.8);
   - the right navigation is visible (top tabs ≥ 768 px, bottom bar below);
   - the main task works by tap on phones and by click and keyboard on desktop.
   Components are exercised on a `/lab` route (dev and test builds only) before a real screen uses them.
3. Visual snapshots (`toHaveScreenshot`) are added **only after** a screen is signed off, and
   only for the desktop and phone Chromium projects.

## Where things stand (verified 2026-11-10)

| Area | State |
| --- | --- |
| `sanguinesheet.app` | Working reference app; last commits `1a9ff8f` (Oct 22) and `6492523` (WP3: owner config, today). |
| Backend | Progeny 1.0.1 interpreter + CLI, 57 tests pass. |
| `kindredkeeper/` | Week-1 foundation done (WP1–WP5, 2026-11-10): Next 16.4.6 app with rules logic, Nocturne components, responsive shell, Core and Roll screens (in-memory character), backend. WP6–7 done (2026-11-12): characters saved as 1.0.2 documents, Progeny import/download, backup/restore. `npm run check` and Playwright (desktop, phone, phone-webkit) green. Not pushed yet. |
| Owner details | Decided: Daniel Vayalil, repo `vayalildanie/kindredkeeper`, feedback `danielvayalil@yahoo.com`, no Ko-fi, no domain yet, cdarkmoon credited for inspiration only. |

## Work packages

### Week 1 (Nov 10–16): foundation — plan: `docs/superpowers/plans/2026-11-10-kindredkeeper-foundation.md`
- [x] **WP1 Scaffold + test harness:** new app, Vitest, Playwright's three projects, `/lab`, provenance guard, CI.
- [x] **WP2 Rules logic:** dice, ratings, vitals, ported test-first.
- [x] **WP3 Backend:** Python Progeny package copied in, tests green under uv.
- [x] **WP4 Nocturne tokens + components:** theme, clan accents, `Pips`, `TrackerBoxes`, `HungerDrops`, `DiceTray`.
- [x] **WP5 App shell + Core and Roll screens:** responsive navigation; Core and Roll work on desktop and phone (in-memory character).

### Week 2 (Nov 17–24): data, PWA, ship
Plans: `docs/superpowers/plans/2026-11-10-kindredkeeper-data.md` (WP6–7, 11 tasks), `…-screens.md` (WP8, 6 tasks), `…-ship.md` (WP9–10, 7 tasks). Run them in that order. Ruling W1: backups from the old local `sanguinesheet.app` are not imported; its characters exist as Progeny files, which import directly.
- [x] **WP6 Contract 1.0.2:** old plan Tasks 4–11 (`docs/superpowers/plans/2026-11-05-document-foundation.md`) re-targeted at `kindredkeeper/`: `schema/version.json`, migration chain, generated TS types, normalizer, shared fixtures.
- [x] **WP7 Storage + import/export:** characters saved as documents, Progeny import, JSON download, (old-backup converter dropped — Ruling W1), Play/Edit lock.
- [ ] **WP8 Remaining screens:** Powers, Story, Advance, Combat, each with the two-layer tests.
- [ ] **WP9 PWA:** manifest + new icons, service worker, offline reload test, install/update flow, Lighthouse installability check in CI.
- [ ] **WP10 Ship:** push to GitHub (MIT, LICENSE with both copyright lines), arm64 Docker image, Pi + HTTPS runbook `docs/DEPLOY-PI.md`, newcomer guide.

**Cut line:** WP1–7, 9 and 10 are the release. If time runs short, ship WP8's screens as
read-only views and finish editing after the 24th.

## Commands

From `kindredkeeper/` once WP1 lands (`sanguinesheet.app/` has the same `dev`/`check`):

| What | Command |
| --- | --- |
| Dev site | `npm run dev` → http://localhost:3000 (component lab at `/lab`) |
| Unit + component tests | `npm test` (watch: `npx vitest`) |
| Browser tests, all viewports | `npm run test:e2e` (one project: `npx playwright test --project=phone`) |
| Lint + types + unit + build | `npm run check` |
| Backend tests | `cd backend && uv sync --locked && uv run pytest` |
| Validate / normalize a sheet | `uv run progeny validate file.json` / `uv run progeny normalize in.json -o out.json` |

## How to see progress
- Tick boxes here; checkbox steps inside each plan.
- `git -C kindredkeeper log --oneline`.
- `npx playwright show-report` after an e2e run shows every viewport.

## Rules for every session
1. Execute the plan; no re-brainstorming a decided topic.
2. Test first, watch it fail, then implement. Commit at the end of every task.
3. Read `node_modules/next/dist/docs/` before touching Next code.
4. Never copy files from `sanguinesheet.app/public/` or `sanguine.css`; never put real character files in fixtures.
