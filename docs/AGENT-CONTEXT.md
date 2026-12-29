# KindredKeeper: agent context

Short brief for an agent continuing development. Read this, then `HANDOFF.md` and `ROADMAP.md`. Where this file and the code disagree, the code wins; fix this file.

## What it is
A Vampire: The Masquerade 5th Edition character keeper. Next.js 16 PWA; this folder is the repo root (github.com/vayalildanie/Kindred-Keeper). Characters are YAML files (see Character format below). Free, non-commercial, MIT for original code; Paradox art under the Dark Pack (see `docs/DARK-PACK-LEGAL-NOTES.md`). The early design was inspired by sanguinesheet.app (cdarkmoon); that reference lives only in the owner's private archive repo, and nothing from it may be copied here.

## Character format
- One YAML file per character. Approved design: `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md`. Writer's guide: `docs/CHARACTER-FORMAT.md`; template: `templates/character.yaml` (copied to `public/character-template.yaml`, a test keeps them identical).
- Library: `src/lib/sheet/` — `readSheet` (open + validate, warnings with line numbers), `edit.ts` (comment-preserving edits by splicing the source text; never re-serialise), `advantage-edits.ts` (adds, changes and removes one advantage or flaw), `limits.ts` (Blood Potency by generation, specialties per skill, 6 dots at most), `list-edits.ts` (the same for specialties and convictions), `story-changes.ts` (physical Story scalar and bounded section source diffs/replay), `match.ts` (re-import by `tracking.id`, option B; import and export run from `src/lib/storage/import-file.ts`), rules data in `src/lib/sheet/data/rules.json` (`verified: false`; its Blood Potency table drives Blood Surge and mend). Predator reference data: `src/lib/predators/` generated from `docs/predator-types.yaml` (`npm run gen:predators`).
- Storage: `src/lib/storage/sheets.ts`, keys `kk.sheet.index`, `kk.sheet.<uuid>` (the YAML text exactly as written), `kk.sheet.active`, `kk.locked`. Import and export are YAML only. JSON is out of the plan: no JSON import, export or notice (the pre-YAML notice was removed 2026-12-03; old `kk.doc.*` keys are simply ignored).
- Saved characters are **test data until 2.0** (owner, 2026-12-03): a format change may remove characters saved by an older version after offering a download (`old-format-notice.tsx`). Keep that notice; don't build migrations before 2.0, which is where keeping characters across updates belongs.
- Shared fixtures `schema/sheet-fixtures/` (kept byte-exact by `.gitattributes`); regenerate outputs with `npx tsx scripts/sheet-fixtures.ts --write` and review them. Python checker in `python/` (`python/.venv/Scripts/python -m pytest -q`) reads the same fixtures.
- Screens: Neon Nocturne (`src/components/neon/`, styles `src/app/neon.css`, reference `docs/mockups/e4-neon.html`). Command line rules in `src/lib/rules/aliases.ts`, `command.ts` and `run-command.ts`; Since 1.05 the receipts live in the character file (`receipts:`, `src/lib/sheet/receipts.ts`), each with its `changes`; `undo` (`undoLast`) and `redo` (`redoReceipt`, 1.07) live in `src/lib/sheet/changes.ts`, and `reroll`, `willpower` and a waiting Blood Surge read the file (`src/components/neon/use-roll-log.ts`, `src/lib/rules/receipt-entry.ts`).

## Non-negotiables

### 1. Fully local, low latency
- After first load the app makes **zero network requests**. No CDN fonts, scripts, analytics, icon fonts or remote images. Fonts are system stacks only (no font files); verify with the Network panel offline.
- All character data stays on the device (`kk.*` localStorage keys today). No accounts, no sync, no server calls at runtime. The Python checker is a test tool, not a runtime dependency.
- Theme and clan colour must resolve in **CSS only** (a `data-clan` attribute on `<html>` selecting CSS custom properties). No JS colour computation at render time, no runtime image processing.
- Clan art ships as small local files that are precached. Prefer one SVG per clan, or one single-colour transparent PNG per clan recoloured with CSS `mask-image` + `background-color: var(--clan-icon)`, so each clan needs one file, not one per colour.
- Suggested targets (my proposal, not yet agreed): interaction feedback under 100 ms, Lighthouse performance 95+ on a mid phone, no layout shift when a clan changes, all clan art under about 100 KB total.

### 2. Stay a real PWA (done; a Lighthouse installability check in CI is still open)
- Done: `src/app/manifest.ts`, icons from `npm run icons` (`scripts/make-icons.mjs`), a hand-written worker generated after `next build` (a static export to `out/`) by `scripts/build-sw.mjs` from `scripts/sw.template.js` (`out/sw.js`, cache `kk-<build id>`, scoped to the base path from `NEXT_PUBLIC_BASE_PATH`; GitHub Pages uses `/Kindred-Keeper`), `src/lib/pwa/register-sw.ts`, the Update available prompt, and offline and update tests in `tests/e2e/offline.spec.ts` and `tests/unit/pwa/`. Serwist was not used. `npm run build` now also writes the worker, so always build with it.
- Precache the app shell, fonts and clan art. HTML network-first with cache fallback; static assets cache-first with a versioned cache name. Never cache anything that lets stale JS read a newer document schema.
- Needs HTTPS: GitHub Pages and Cloudflare provide it. The offline reload test lives in `tests/e2e/offline.spec.ts`.
- Every write goes through `src/lib/sheet/edit.ts` and is re-read with `readSheet`; storage refuses text that does not open.

### 3. Repo rules
- Next 16 differs from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code.
- Never push or change GitHub settings without the user's explicit go-ahead. Real character files (kept in the owner's private archive) must never enter this repo; fixtures are anonymised.
- Stat keys are canonical lowercase with underscores (`animal_ken`); the reader also accepts spaces and any case. TypeScript and Python must agree on every case in `schema/sheet-fixtures/` (sheet, warning codes, paths and lines).
- Commit trailer: `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## Theme model
One style only: the Gothic clan glow (the noir style was dropped with the move to Neon Nocturne). The character's clan sets `data-clan` on `<html>` (`useDocumentClan`, key via `clanCssKey`). Shared tokens in `globals.css`; Neon tokens and layout in `neon.css`. Label colour on a clan fill stays `clanFgColour()` (white or `#0b0c10`).

## Clan colour dictionary (hardcode this)

**Source of truth is code:** `CLAN_ACCENTS` and `deriveClanColours()` in `src/lib/clans.ts`. `npm run gen:clans` writes one rule per clan into `globals.css` (`src/lib/clan-css.ts`): `--clan`, `--clan-text`, `--clan-fg`, `--clan-icon`, `--clan-pip`, `--clan-pip-border`, `--clan-soft`, `--glow`, `--glow-lg`, `--glow-text`. `tests/unit/clans.test.ts` fails if CSS and code disagree or any contrast or distinctness threshold is missed (`text` >= 4.5:1, `icon`/`pip` >= 3:1 on the background, surface and lightest panel). Never edit the generated block by hand.

Uniqueness (done 2026-11-24): every clan pair is at least 18 apart by CIE76 distance, enforced by a test, **except** Caitiff `#d9dbe0` (cool ash white) and Thin-blood `#f2f1ee` (warm bone white), which are deliberately colourless and similar. Still never rely on colour alone: the clan name always accompanies it.

## Clan art
- Done: `public/clan-art/` holds 32 SVGs (a badge symbol and a name logo per clan) traced by `scripts/trace-clan-art.mjs` from Paradox's official asset pack (source PNGs in the git-ignored `assets/dark-pack/`). Not MIT; its README says so. Lit with CSS masks in the clan colour.
- The official Dark Pack logo is in `public/dark-pack/` (unaltered, not MIT).
- Never take art from the reference app, wikis or unofficial "vector" sites.

## Latency testing (same suites as the functional tests)
Low latency is a tested property. Proposed budgets (my numbers; adjust once measured on a mid Android phone):
1. **Interaction (Playwright, `phone` and `desktop`):** tapping a pip, tracker box or Hunger drop updates the DOM and storage in under 100 ms (`performance.now()` around the click, or Event Timing / INP), on a character with a full sheet.
2. **Offline (WP9 `offline.spec.ts`):** with `context.setOffline(true)`, reload to interactive in under 1 s with no failed requests.
3. **No-network guard:** after load, fail on any request to another origin (fonts, analytics, CDN).
4. **Bundle budget (CI, after `next build`):** a script reads the build output and fails above a set first-load JS size; any new animation library must justify its weight here.
5. **Lighthouse CI (with the WP9 installability step):** performance 95 or more on a throttled mobile profile, with INP and CLS thresholds.
6. **Clan switch:** changing character (and so clan) causes no layout shift (layout-shift observer) and finishes within one frame.
Put 1, 2, 3 and 6 in the existing Playwright projects beside the layout tests; 4 and 5 in CI.

## V5 sheet minimum: terms and what is required
This section is the distilled result of an early research report (2026-11-24, `V5 character sheet minimum stats.md`, left behind in the owner's old workspace, not in this repo). Everything the project uses from it lives here, in the format spec, in `src/lib/sheet/data/rules.json` and in the character-creation spec; the report itself is no longer needed. The core book was NOT readable by the researchers, so every creation number is secondary-sourced. Keep them in an editable config table with an "unverified" flag. Definitions are paraphrased; ship no rulebook text or power descriptions. Warn on budgets, never block saving on them (an official pregen has 23 attribute dots).

**Roll-critical (the only fields that block a save):** name; 9 attributes (1-4 at creation, 22 dots); 27 skills (0-4, templates of 29/26/22 dots); Hunger 0-5 (start 1); Blood Potency 0-10 (stored as a number, effects looked up from one table, Bane Severity derived); Humanity 0-10 (start 7) with Stains; Health max = Stamina + 3 and Willpower max = Composure + Resolve, each with Superficial and Aggravated damage.

| Term | Meaning (own words) | Required? |
|---|---|---|
| Clan | Lineage; fixes 3 in-clan disciplines, a bane and a compulsion. 14 clans plus Caitiff and Thin-blood as choices | Creation-required; free-text fallback |
| Sire | The vampire who made the character; free text | Optional, may be omitted entirely |
| Generation | Distance from the first vampire (4th-16th); a childe is sire's +1; sets the Blood Potency range and thin-blood status (1.14, `limits.ts`) | Optional, nullable integer |
| Discipline | Power set rated 0-5 dots. Powers have their own level (and amalgam prerequisites). Rituals, ceremonies and Alchemy formulae are separate lists | Creation: 2 dots + 1 dot in two in-clan disciplines, +1 dot from predator type (may be out of clan) |
| Predator type | Feeding style: grants a discipline dot, a specialty, some advantage/flaw dots, sometimes a Humanity change | Creation-required; nullable; off for Thin-blood |
| Advantages | Umbrella for Merits, Backgrounds, Loresheets (needs a `kind` field); 1 to 6 dots each | No creation limit since 1.14; the 7 dots belong to the later creation guide |
| Flaws | Drawbacks, 1 to 6 dots each (`from:` says where one came from); a penalty in a roll (1.14 patch) | No creation limit since 1.14; the 2 dots belong to the later creation guide |
| Convictions + Touchstones | 1-3 personal rules, each paired with a Touchstone (a living mortal per most sources) | Creation; optional to display |
| Ambition / Desire | Long-term goal / short-term want, text | Creation; text only |
| Specialty | Free-text focus on a skill (free ones come from Academics, Craft, Performance, Science, one any, one predator) | Creation |
| XP | Total and spent; start 0/15/35 by age, sources conflict | Optional, free numbers |

**Clan-dependent rules to enforce:** each clan may take only its 3 in-clan disciplines at creation (plus the one predator dot, which may be out of clan); Caitiff have none and pick any two; Thin-bloods have Blood Potency 0, no in-clan disciplines, use Thin-blood Alchemy (formulae need their own list: name, level, distillation method) and 1-3 Thin-blood Merits matched by Flaws. Clan table is in the report and must be stored as a data file.

**Experience costs (as implemented, `src/lib/rules/xp.ts`):** charged only while Advance's "Spend experience" is
on, summing every level in between (Strength 3 → 5 = 4×5 + 5×5). Lowering is free (a refund of what this session
raised); a raise is never blocked.

| Trait | Experience |
|---|---|
| Attribute | new level × 5 |
| Skill (a new skill's first dot costs 3) | new level × 3 |
| New specialty | 3; the first in Academics, Craft, Performance or Science is free once the skill has a dot (1.14) |
| Discipline | new level × 5 in clan (Thin-blood Alchemy for a thin-blood), × 6 Caitiff, × 7 otherwise (also an unknown clan or a Storyteller's own) |
| Blood Sorcery ritual, Oblivion ceremony, Thin-blood formula | level × 3 (ceremonies aren't in the core table; priced like rituals) |
| Advantage (merit, background, loresheet) | 3 per dot |
| Blood Potency | new level × 10 |

Never charged: play values, maximums, clan, experience earned, Discipline powers, flaws.

**Expandable design:** core (above) always on; optional modules switchable per sheet: sire/concept, chronicle/tenets, XP ledger, Resonance, rituals/ceremonies, Alchemy formulae, Loresheets, coterie/haven, combat shortcuts.

## Legal minimum (details in `DARK-PACK-LEGAL-NOTES.md`)
Free and non-commercial. No payments, ads or in-app purchases. Show the Dark Pack logo, the exact copyright notice, and a "not official material" statement in the app. No verbatim rulebook text. Names, dot ratings and ids are fine.

## State and next steps
- Version 2.0 (built on `v2.0-file-notes`, not live): `src/lib/predators/offers.ts` works out what a predator type offers, and both readers use it: no `out-of-clan` note for an offered Discipline (`outOfClan`, so the price, is unchanged) and a `predator-specialty` note when its specialty is missing. `FileNotes` shows on Core too and reads `use-file-notes.ts`. The blank character is a Thin-blood; `setClan` starts Blood Potency at 1 when leaving it. `undoLast` puts a damage track back as a whole, so superficial damage survives. Tests: `tests/support/` holds a second copy of the rules.
- Version 1.14 patch (live since 2026-12-28): `resolvePoolTrait` reads merits, backgrounds, loresheets and flaws last, by name without brackets; `parsePool` subtracts a flaw; `advantageRollName` is what a tap on Story writes. The app stays 1.14 and the file format is the same.
- Version 1.14 (live since 2026-12-28): `limits.ts` reads the Blood Potency ranges by generation from `rules.json`; the readers only add notes, and the store and the controls enforce. Generation changes in ordinary editing (`setGeneration`, `generation-card.tsx`) and is one of the values receipts track. `editAdvantage` renames or re-dots one entry in place; `costOfEntry` and `nextSpecialtyCost` price through `priceChanges`. The 7 and 2 creation dots are gone for now.
- Version 1.13 (live since 2026-12-27): `list-edits.ts` adds and removes one specialty or conviction and `advantage-edits.ts` adds an advantage or flaw, each checked by re-reading; `story-changes.ts` undoes them as section snapshots. Core's specialties open by double-click or hold (`use-press.ts`) and are free; an advantage added while spending is charged by its name's total dots and marked `from: play`; a flaw is listed at 0. Suggestions: `docs/skill-specialties.yaml`, bundled by `npm run gen:specialties`.
- Version 1.12 (live since 2026-12-25): `odds.ts` counts a roll's chances exactly and `willpower.ts` is the one rule for which dice Willpower re-rolls (command, preview and chip all use it); "About to roll" shows both; the odds have a per-device switch (`use-odds.ts`, `kk.odds`); Notes keep every blank line (`setNotes` in `edit.ts`) and grow to 15 lines.
- Version 1.11 (live since 2026-12-24): the Diff chip edits the typed roll (`addDiff`, `diffNumber` in `command.ts`), `planPool` previews `() diff N` at 0 dice, the lit chips run `Diff`, `Blood Surge`, `Willpower`, `Rouse`, and the clan name (28px letters) shrinks in short windows instead of hiding.
- Version 1.10 (2026-12-22): the left column folds to icons (`use-rail-open.ts`), the centre stops at its 1280 look (`--main-max: 718px`), control sizes are `--h-*` variables (smaller with a mouse, 1.09 sizes on touch), and the tab icon is linked under the base path. Details in `docs/ROADMAP.md` "Done".
- Version 1.08 (2026-12-09): eight-box Command Key on More (**Hunger**, **Humanity**, **Earning XP** with `help`, and **Healing Damage** last), regrouped quick chips (`Rouse`, `Blood Surge`, `Willpower` hot + `(dex, stealth)`, `(int, investigation)`, `(cha, persuasion)`, `chip-gap` spacer, lowercase `reroll`, `undo`, `redo`, `clear`, `help`), and `heal` removed (use `mend`, `rest`, or Core's damage boxes; old `heal` receipts still undo). `sheet: 1.05`–`1.08` files all open (`min: "1.05"`).
- Version 1.07 (2026-12-09): strict parenthesized comma roll syntax `(dex, stealth)` with `+`-separated modifiers outside `)` (`specialty`, `bs`, `diff N`, `rouse`), single-source alias table (`src/lib/rules/aliases.ts`) with live skill auto-expansion on `,`, `)`, and space (`inti`, `perf`, `pers`, `stre` 4-letter prefixes; 3-letter attributes stay as typed; Disciplines never auto-complete), `CommandBar` auto-pairing `(` → `()` with live preview even without `diff` plus Blood Surge and Redo chips, atomic inline `(pool) bs` rolling the Blood Surge Rouse check + surged pool in one combined receipt, `redo` (`redoReceipt` + per-character stack in `useRollLog`) restoring exact undone dice without re-rolling, Core Aliases card, and More Command Key card (`sheet: 1.05` and `sheet: 1.06` files remain valid, `min: "1.05"`).
- Version 1.06 (live since 2026-12-08): empty-receipt Normal & Hunger dice key (`dice-key.tsx`), desktop floating hover tooltips on Powers with mobile inline tap-to-open, `PowerCard` notes in parentheses, `"From your file"` badge removed from Powers, and `docs/skill-specialties.yaml`.
- 1.05 part B (live since 2026-12-08): buying powers. `src/lib/powers/` bundles the power list (`data.ts`, generated by `npm run gen:powers` from `data/powers/powers.yaml`) and checks amalgams and prerequisites (`qualify.ts`). A new dot opens the picker (`src/components/neon/power-picker.tsx`); picks go through the store's `editDiscipline`, which rebuilds the whole `disciplines:` section in a fixed layout (`src/lib/sheet/disciplines-section.ts`) and records whole lists in the receipt (`diffLists` in `changes.ts`), so one undo takes back a session. While spending, an unmet amalgam or prerequisite is blocked; unlocked it only warns, and Lock shows a reminder (`use-lock-guard.tsx`). Each new dot brings one free rite (`xp.ts`).
- 1.05 part A (live since 2026-12-07): character format 1.05 (`sheet: 1.05`); receipts saved in the file (30 at most) so undo works across a reload, export and import; three states: locked (play; the app opens locked, an import locks it, commands run only here), unlocked (editing; one `edit` receipt per stretch, a Lock line instead of the command line) and spending (one `spend` receipt; receipts put away, clan fixed, no import, export or delete); Include Receipts on More → Settings.
- Version 1.04 (live since 2026-12-02), mostly the Powers tab: character format 1.04 (`sheet: 1.04`, all 12 Disciplines with `dots:`, leveled rites), Powers stage 1 and the locked view (every Discipline, lit cards with Dark Pack symbols, folding "Not learned yet" rows, dots and Blood Potency while unlocked), and spending experience (Advance's switch, `priceChanges` in `src/lib/rules/xp.ts`, the header chip). The power list for the next step is `docs/DISCIPLINE-POWERS-CONTEXT.md` (a draft the owner is polishing; entries need no book or page).
- Version 1.03 (2026-12-01): dice symbols (More → Settings), one receipt open at a time, one undo history that includes taps on the sheet (Willpower receipts name their roll), `mend agg`, `rest agg`, `remorse`, `;` to chain commands. Details in `docs/ROADMAP.md` "Done".
- Version 1.02: `willpower` (alias `wp`) is the V5 Willpower re-roll (1 superficial Willpower, up to 3 normal dice, Impaired when no box is free); `bloodsurge` (`bs`) adds dice by Blood Potency to the next roll; `mend` heals superficial Health for Rouse checks; `rest` recovers Willpower; rolls take a bare pool or `(pool)` with `diff N` and a Rouse reminder; aliases `r`, `rr`, `u`, `wp`, `bs`; `reroll` stays free. The rules as implemented are listed in `src/lib/rules/AGENTS.md`.
- Done, next and later: `docs/ROADMAP.md` (the one task list). 1.09 is layout and margins, 1.10 the compact frame, 1.11 the Diff chip and clan names, 1.12 odds, the Willpower preview and Notes, 1.13 specialties, convictions, advantages and flaws, 1.14 generation, dots and limits; character creation is tabled.
