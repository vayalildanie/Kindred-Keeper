<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# KindredKeeper: guide for engineers and agents

An installable, offline PWA character keeper for Vampire: The Masquerade 5th Edition. Each character is a
hand-editable **YAML file**. The app reads it, lets you tap to change tracked values and roll dice from a command
line, and writes every change back into the same text, keeping the user's comments and layout byte for byte.
The look is **Neon Nocturne**: dark, with the character's clan colour glowing through the interface.

## What is done (as of 2026-11-29)

- **Character format:** YAML reader, comment-preserving editor, import/export, re-import matching by `tracking.id`,
  a template and a newcomer guide. A Python reader gives the same results on shared fixtures.
- **App:** five pages (Core, Powers, Story, Advance, More); command line with a dice preview that marks Hunger dice
  before you roll; numbered roll receipts (messy criticals, bestial failures, Willpower re-rolls, Rouse checks);
  several characters in browser storage; a lock; an old-data notice.
- **PWA:** manifest, icons, hand-written service worker (offline after one visit), "Update available" prompt.
- **Clan art:** the header badge shows the clan symbol and the page rail shows the clan's name lettering, both lit
  in the clan colour. Every logo is sized so its letters are the same height.
- **Dev tools:** a "Preview clan" bar (dev server only) to try any clan's colours and art without editing a file.
- **Not done yet:** editing on Powers and Story, spending experience, deployment (Docker on a Raspberry Pi), the
  public repo. Full list: `docs/ROADMAP.md`.

## Run it on a new machine

Needs **Node 24+** (and Python 3.12 only for the Python checker). From this folder (`kindredkeeper/`):

```bash
npm ci                      # install exact dependencies from package-lock.json
npm run dev                 # dev server at http://localhost:3000 (shows the Preview clan bar)
npm test                    # unit and component tests (Vitest); watch mode: npx vitest
npm run check               # lint + typecheck + unit tests + production build (what CI runs first)
npx playwright install --with-deps chromium webkit   # once per machine, for browser tests
npm run test:e2e            # browser tests: desktop Chrome, Pixel 7, iPhone 14 (builds and serves on :3123)
npm run build && npm start  # production build and server (writes public/sw.js after the build)
```

Python checker: `cd python && pip install "ruamel.yaml>=0.18" "pytest>=8" && python -m pytest -q`.

Visual screenshot baselines exist for Windows only. On macOS or Linux, `tests/e2e/visual.spec.ts` fails until you
create that system's baselines once with `npx playwright test tests/e2e/visual.spec.ts --update-snapshots`.

## Read in this order

1. `docs/CHARACTER-FORMAT.md` and `templates/character.yaml`: what a character file looks like. Everything serves this.
2. `docs/AGENT-CONTEXT.md`: architecture, V5 rules as implemented, decisions. `docs/ROADMAP.md`: done and left.
3. `src/lib/sheet/`: the core, no React. `read.ts` + `read-*.ts` turn YAML into a typed `Sheet` (`types.ts`) plus
   warnings; `edit.ts` changes one value in the text without disturbing anything else; `schema/sheet-fixtures/`
   holds the shared input/output cases.
4. `src/lib/rules/`: `dice.ts` (pools, criticals, bestial failures), `command.ts` (typed text to a pool, Tab
   completion), `run-command.ts` (runs a command, returns new text and a receipt).
5. `src/lib/storage/sheets.ts` (localStorage, `kk.sheet.*` keys) and `src/lib/character/use-active-sheet.ts`, the
   one hook the screens use. Every tap goes through its `edit()`.
6. `src/components/neon/`: `neon-shell.tsx` (frame, badge, rail sign), `command-bar.tsx`, `dice-preview.tsx`,
   `receipt.tsx`, `dev-clan-bar.tsx`, `pages/*.tsx`. Styles: `src/app/neon.css`; clan colours: `src/lib/clans.ts`.
7. PWA: `scripts/sw.template.js` (strategy), `scripts/build-sw.mjs` (precache list), `src/lib/pwa/register-sw.ts`.
8. Clan art: `scripts/trace-clan-art.mjs` turns PNGs into the SVGs in `public/clan-art/` and writes
   `src/lib/clan-logo-metrics.json`; `src/lib/clan-art.ts` sizes the rail logos.

Tests mirror the source: `tests/unit/<area>/`, browser tests in `tests/e2e/`.

## Rules that bite

- **Test first.** Write the failing test, watch it fail, then make it pass. `npm run check` and `npm run test:e2e`
  must be green before a commit.
- **React Compiler is on.** Don't change `ref.current` while rendering (read, then write), and don't call storage
  reads during render: keep such values in `useState` and refresh them explicitly.
- **Never rewrite the user's file wholesale.** Edits go through `src/lib/sheet/edit.ts`; a value the editor can't
  change surfaces as `editError`, never a silent failure.
- **Dark Pack licence:** own-words text only; the notice is `CREDITS.darkPack.text`, verbatim. Paradox art
  (`public/clan-art/` is traced from it) must be replaced or kept out before the repo goes public.
  The source PNGs live in the git-ignored `assets/dark-pack/` (see its README); re-run
  `node scripts/trace-clan-art.mjs` after changing them.
- **Never commit real character files** (`../Progeny/`), never push or create the public repo without the owner's
  go-ahead.

## Hand-off prompt for the next session

> Continue KindredKeeper in `my_site/kindredkeeper/` (Next.js 16 PWA, YAML character sheets for VtM V5, Neon
> Nocturne look). Read `AGENTS.md`, then `docs/ROADMAP.md` and `docs/AGENT-CONTEXT.md`. Run `npm ci`, `npm run check`
> and `npm run test:e2e` to confirm a green start. Next goal: <pick from ROADMAP "What is left", e.g. editing
> disciplines and merits on the Powers page, spending experience on Advance, or the Docker + Raspberry Pi deploy>.
> Work test-first, keep the user's YAML comments intact through `src/lib/sheet/edit.ts`, follow the Dark Pack
> rules above, commit only when I ask, and never push without my go-ahead.
