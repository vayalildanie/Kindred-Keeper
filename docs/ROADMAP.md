# KindredKeeper roadmap

Updated 2026-11-29. Current architecture and rules: `docs/AGENT-CONTEXT.md`. Character file format:
`docs/CHARACTER-FORMAT.md`. Handoff for a new chat: `docs/HANDOFF.md`.

## Decisions

| Decision | Choice |
| --- | --- |
| Where the product lives | Its own repo, github.com/vayalildanie/Kindred-Keeper (this folder is the root), split out on 2026-11-29 with its full history. The old private workspace repo (github.com/vayalildanie/kindredkeeper, tag `reference-website`) keeps the inspiration reference and real character files; neither ever enters this repo. |
| Character format | **YAML**, one file per character, written by hand or from `templates/character.yaml`. Spec: `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md` (approved). Replaces the retired Progeny JSON format. |
| Look | **Neon Nocturne** (mock-up `docs/mockups/e4-neon.html`): command line with dice preview, numbered roll receipts, clan colour with glow. Plain CSS in `src/app/neon.css` plus Tailwind v4; no component library. |
| Storage | Browser only (localStorage, `kk.sheet.*` keys). The stored value is the user's YAML text; taps edit single values and keep comments and layout. |
| PWA | Installable, offline after first visit, update prompt. Hand-written service worker (`scripts/sw.template.js`, built by `scripts/build-sw.mjs`). |
| Second reader | `python/kk_sheet/` reads the same files; `schema/sheet-fixtures/` keeps it in step with the TypeScript reader. |
| Hosting | **GitHub Pages** (decided 2026-11-29): static export (`output: "export"`) built with `NEXT_PUBLIC_BASE_PATH=/Kindred-Keeper`, published by `.github/workflows/pages.yml` after CI passes. Players' data stays in their own browsers. A Raspberry Pi (Caddy serving `out/`) or Cloudflare Pages remain options; they serve the same `out/` folder. |

## Test method (every change)

1. **Behaviour (Vitest + Testing Library, jsdom):** write the failing test first, by role and accessible name.
   Dice take an injected `rng`, so roll tests are exact.
2. **Layout (Playwright):** `desktop` Chromium 1280×800, `phone` Pixel 7, `phone-webkit` iPhone 14. Specs assert
   invariants: no horizontal scroll, tap targets ≥ 44 px on phones, the right navigation per width.
3. **Visual baselines** (`tests/e2e/visual.spec.ts`) only for signed-off screens; win32 only for now.

## Version 1.01 (2026-11-29)

- **Lock:** play values (Hunger, Health/Willpower damage, Humanity, stains, Rouse, Feed) always editable and saved;
  build values (dots, maximums, experience, clan) only while unlocked. Guarded in the store (`build()` in
  `use-active-sheet.ts`) as well as the UI; the `xp` command is refused while locked.
- **Story:** a Clan box writes `clan:` through `setClan` (`edit.ts`), so it is kept on export.
- **Export:** an "Include roll history" box (off by default) appends the receipts as YAML comments (`src/lib/rules/history.ts`).
- **Commands:** `undo` restores the text before the last command and removes its receipt; `reroll` does that for the
  last roll (pool, Rouse or Willpower re-roll) and runs the same command again. Both stop if a tap, import or
  character switch changed the sheet since. The V5 Willpower re-roll is now `wp reroll`. Logic: `use-roll-log.ts`.
- **Dark Pack logo:** the official logo (`public/dark-pack/`) replaces the placeholder on More and is precached.
- **Receipts fold:** the "Receipts" heading folds them, leaving the newest result's one line. On screens 760 px and
  wider the whole side column folds away (a "Show receipts" tab on the right edge brings it back) and any command
  reopens it; on phones the fold stays when a command runs. Remembered per device (`kk.receipts`,
  `use-receipts-open.ts`).

## Where things stand (version 1.01, 2026-11-30)

| Area | State |
| --- | --- |
| Format core | Done: reader, comment-preserving editor, re-import matching by `tracking.id`, template and newcomer guide, Python checker. Plan `2026-11-29-yaml-format-core.md`. |
| App on YAML + Neon | Done: five pages (Core, Powers, Story, Advance, More), command line, dice preview, receipts, import/export, lock, old-data notice. Plan `2026-11-29-yaml-app-neon.md`. |
| Checks | `npm run check` green (536 unit tests, build); Playwright 55 pass, 5 skipped; Python 14 pass. |
| Git | `main` on GitHub; deployed to GitHub Pages after CI. |

## What is left

- [ ] **Editing on Powers and Story:** disciplines, merits, backgrounds, flaws, convictions, touchstones (read-only today).
- [ ] **Spending experience** on the Advance page.
- [ ] **`humanity: 5` short form:** accept it, or warn (today it silently reads as 7).
- [ ] **Deferred minors** from the reviews:
  - a re-roll right after switching characters charges the new character's Willpower;
  - an unsaved change (storage full) is lost on switching characters;
  - no cap on typed pool size (`9999999` freezes the preview);
  - undo history lives only for the visit (memory only);
  - the inline confirmations don't take keyboard focus;
  - the dice preview is announced on every keystroke;
  - Dismiss on the old-data notice deletes without asking; its download can be invalid JSON;
  - `xp +N` has no upper limit; a partly failed save shows "Not saved";
  - editor: `setPath` throws on alias and keyless flow values; a name given as an alias gets a misleading error;
    Python and TypeScript differ on rare inputs.
- [x] **Dark Pack logo:** the official logo on More (1.01).
- [x] **Clan badge (low priority, small touch):** the header badge shows the clan's symbol, traced to SVG
  (`public/clan-art/<key>-icon.svg`, made by `scripts/trace-clan-art.mjs` from the PNGs in the git-ignored
  `assets/dark-pack/clan-logos/`) and lit as a stencil in the clan colour. Custom clans keep "KK".
- [x] **Clan logo in the rail (low priority):** the traced clan name (`public/clan-art/<key>-logo.svg`), rotated
  upright in place of "OPEN ALL NIGHT". **Sizing rule (decided 2026-11-29): equal letter height.** Measure each
  logo's letter body (the rows holding the middle 80% of its ink, which leaves out swashes and ornaments) and scale
  so that band is the same height for every clan, capped by the available length. Short names (Brujah, Toreador)
  stay shorter overall, and Toreador's swashes may run past the band. Fitting all logos to one box was rejected
  (Toreador lit ~570 px against Tzimisce ~3,960), and so was equal glowing area (letter sizes then vary).
  Done: `scripts/trace-clan-art.mjs` writes `src/lib/clan-logo-metrics.json`; `src/lib/clan-art.ts` sizes each logo
  (28 px letter body, 260 px longest); custom clans keep "Open all night".
- [x] **Better clan symbols:** 15 badge symbols now come from Paradox's official `WoD-Logos-and-Symbols.zip`
  ("WoD Community Assets" Dropbox, linked from the Free Content page), kept in the git-ignored
  `assets/dark-pack/wod-pack/`. The lettering logos in the pack are the same files as the wiki ones.
- [x] **Tremere symbol:** the pack has no Tremere PNG, but its 3600 px `VTM_Tremere_icon_black.jpg` traces cleanly
  (converted to `clan-logos/tremere-icon.png`), so no EPS converter is needed.
- [x] **Dev clan preview:** in `npm run dev` only, a slim bar above the app ("Preview clan") switches the clan
  colours, badge and rail logo without touching the character file (`src/components/neon/dev-clan-bar.tsx`).
- [ ] **Before the public repo:** `public/clan-art/` is traced from Paradox art, so it is still theirs. Replace it with
  hand-drawn SVGs or files from Paradox's official asset archive, or keep it out of the published repo.
- [ ] **PWA finish:** precache `/character-template.yaml`; Lighthouse installability check in CI; Linux visual baselines.
- [x] **Ship:** own repo (github.com/vayalildanie/Kindred-Keeper) and GitHub Pages deploy.
- [ ] **Optional hosting:** a custom domain (drops the `/Kindred-Keeper` path), or a Raspberry Pi / Cloudflare Pages copy.

## Commands

Run from `kindredkeeper/`.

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
