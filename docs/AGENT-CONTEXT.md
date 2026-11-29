# KindredKeeper: agent context

Short brief for an agent continuing development. Read this, then `HANDOFF.md` and `ROADMAP.md`. Where this file and the code disagree, the code wins; fix this file.

## What it is
A Vampire: The Masquerade 5th Edition character keeper. Next.js 16 PWA (`kindredkeeper/`) plus a Python backend (`backend/`, package `kindred_progeny`) that is the **contract authority** for the Progeny document format (`schema/version.json`, currently `progeny_1.0.2`). Free, non-commercial, MIT for original code. Reference app `../sanguinesheet.app/` is a private clone of someone else's design: never copy its assets, CSS or icons into this product.

**Character format is changing to YAML (branch `yaml-format-core`).** Approved design: `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md`. Writer's guide: `docs/CHARACTER-FORMAT.md`; template: `templates/character.yaml`. Part 1 (done): `src/lib/sheet/` (`readSheet`, comment-preserving edits in `edit.ts`, re-import matching in `match.ts`), shared fixtures in `schema/sheet-fixtures/`, Python checker in `python/`. Part 2 (next plan): storage on `kk.sheet.*`, retiring `src/lib/progeny/`, `schema/fixtures/` and the Progeny contract, and the Neon Nocturne screens (`docs/mockups/e4-neon.html`, Gothic clan glow only, no noir style). Until part 2 lands, the Progeny notes below still describe the running app.

## Non-negotiables

### 1. Fully local, low latency
- After first load the app makes **zero network requests**. No CDN fonts, scripts, analytics, icon fonts or remote images. Self-host fonts through `next/font` (already used) and verify with the Network panel offline.
- All character data stays on the device (`kk.*` localStorage keys today). No accounts, no sync, no server calls at runtime. The Python backend is a contract and test tool, not a runtime dependency.
- Theme and clan colour must resolve in **CSS only** (`data-clan` and `data-style` attributes selecting CSS custom properties). No JS colour computation at render time, no runtime image processing.
- Clan art ships as small local files that are precached. Prefer one SVG per clan, or one single-colour transparent PNG per clan recoloured with CSS `mask-image` + `background-color: var(--clan-icon)`, so each clan needs one file, not one per colour.
- Suggested targets (my proposal, not yet agreed): interaction feedback under 100 ms, Lighthouse performance 95+ on a mid phone, no layout shift when a clan changes, all clan art under about 100 KB total.

### 2. Stay a real PWA (WP9 Tasks 1-3 done on branch `wp9-pwa`; Tasks 4-7 open)
- Done: `src/app/manifest.ts`, icons from `npm run icons` (`scripts/make-icons.mjs`), a hand-written worker generated after `next build` by `scripts/build-sw.mjs` from `scripts/sw.template.js` (gitignored `public/sw.js`, cache `kk-<build id>`), `src/lib/pwa/register-sw.ts`, the Update available prompt, and offline and update tests in `tests/e2e/offline.spec.ts` and `tests/unit/pwa/`. Serwist was not used. `npm run build` now also writes the worker, so always build with it.
- Precache the app shell, fonts and clan art. HTML network-first with cache fallback; static assets cache-first with a versioned cache name. Never cache anything that lets stale JS read a newer document schema.
- Needs HTTPS (Raspberry Pi behind a proxy). Add an offline reload test to Playwright and a Lighthouse installability check to CI.
- Every code path that writes a document goes through `clampToCapacity`; never store a document the importer rejects.

### 3. Repo rules
- Next 16 differs from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code.
- Never push, add a remote, or create the GitHub repo without the user's explicit go-ahead. The workspace repo is private and holds real character files (`../Progeny/`) that must never enter the product repo.
- Skill ids are the stored keys (`"animal ken"` with a space). `setAt` creates missing parents as objects, so write lists whole. Python and TypeScript must give byte-identical output on `schema/fixtures/`.
- Commit trailer: `Co-Authored-By: <current model> <noreply@anthropic.com>`.

## Theme model
The contract's `theme` field is one of `noir`, `gothic`, or 16 `clan-*` values (`src/lib/progeny/defaults.ts`, validated in `rules.ts`). The new design wants **clan colour and visual style as two independent choices**, which that single field cannot express.

Recommendation, no contract change: treat `theme` as the **style** (`noir` or `gothic`) and take the clan colour from the document's existing `clan` field. Map a legacy `clan-X` theme to style `noir` with clan X. Render with `data-clan="<key>"` and `data-style="gothic|noir"`. If the user later wants a clan colour that differs from the character's clan, that is a contract change (backend first, then fixtures, then TypeScript).

| Style | Background | Character |
| --- | --- | --- |
| gothic | `#0a0a0d` with a faint crimson radial glow | Saturated, glowing pips (soft shadow in the clan colour), darker pip borders, serif headings |
| noir | `#101216` | Desaturated about 30%, no glow, flat pips, monospace headings |

Shared tokens already in `globals.css`: surface `#121318`, ink `#e7e3dc`, muted `#9aa0aa`, empty pip `#626573` (3:1 on surface). Label colour on a clan fill stays `clanFgColour()` (white or `#0b0c10`).

## Clan colour dictionary (hardcode this)

**Source of truth is code:** `CLAN_ACCENTS` and `deriveClanStyle()` in `src/lib/clans.ts`. `npm run gen:clans` writes the CSS into `globals.css` (`src/lib/clan-css.ts`), and `tests/unit/clans.test.ts` fails if CSS and code disagree or any contrast or distinctness threshold is missed. The table below mirrors the current output for reading; regenerate it, never edit values by hand. Contrast is measured against the lightest panel (`#15161c`), the surface, and the style background: `text` is at least 4.5:1, `icon` and `pip` at least 3:1 (WCAG non-text). `pipBorder` is decorative because the pip fill carries the meaning. Keys match the repo ("Thin-blooded" is `thin-blood`).

```ts
export type ClanStyleColours = {
  icon: string;      // clan seal / glyph colour
  text: string;      // clan-coloured text, >= 4.5:1 on the style background
  pip: string;       // filled pip and filled tracker box
  pipBorder: string; // pip outline (decorative)
};

export const CLAN_PALETTE = {
  brujah: { accent: "#ff5a36",
    gothic: { icon: "#ff5a36", text: "#ff5a36", pip: "#ff5a36", pipBorder: "#b84127" },
    noir:   { icon: "#db684e", text: "#db684e", pip: "#db684e", pipBorder: "#996259" } },
  gangrel: { accent: "#6fae4a",
    gothic: { icon: "#6fae4a", text: "#6fae4a", pip: "#6fae4a", pipBorder: "#507d35" },
    noir:   { icon: "#79a55f", text: "#79a55f", pip: "#79a55f", pipBorder: "#688062" } },
  malkavian: { accent: "#8a5cd0",
    gothic: { icon: "#8a5cd0", text: "#966cd5", pip: "#8a5cd0", pipBorder: "#634296" },
    noir:   { icon: "#8464b5", text: "#9074bc", pip: "#8464b5", pipBorder: "#6d608d" } },
  nosferatu: { accent: "#8a9a4e",
    gothic: { icon: "#8a9a4e", text: "#8a9a4e", pip: "#8a9a4e", pipBorder: "#636f38" },
    noir:   { icon: "#8b9661", text: "#8b9661", pip: "#8b9661", pipBorder: "#717963" } },
  toreador: { accent: "#e0518f",
    gothic: { icon: "#e0518f", text: "#e0518f", pip: "#e0518f", pipBorder: "#a13a67" },
    noir:   { icon: "#c4608b", text: "#c4608b", pip: "#c4608b", pipBorder: "#8d5e78" } },
  tremere: { accent: "#c81e3a",
    gothic: { icon: "#c81e3a", text: "#d6566b", pip: "#c81e3a", pipBorder: "#90162a" },
    noir:   { icon: "#ae4355", text: "#c06d7b", pip: "#ae4355", pipBorder: "#824f5d" } },
  ventrue: { accent: "#3b74d6",
    gothic: { icon: "#3b74d6", text: "#4f82da", pip: "#3b74d6", pipBorder: "#2a549a" },
    noir:   { icon: "#4a72b7", text: "#5c80be", pip: "#4a72b7", pipBorder: "#50678e" } },
  "banu-haqim": { accent: "#c9a13a",
    gothic: { icon: "#c9a13a", text: "#c9a13a", pip: "#c9a13a", pipBorder: "#91742a" },
    noir:   { icon: "#bda159", text: "#bda159", pip: "#bda159", pipBorder: "#8a7e5f" } },
  hecata: { accent: "#5fae8f",
    gothic: { icon: "#5fae8f", text: "#5fae8f", pip: "#5fae8f", pipBorder: "#447d67" },
    noir:   { icon: "#6fa690", text: "#6fa690", pip: "#6fa690", pipBorder: "#63817a" } },
  lasombra: { accent: "#6c7a9e",
    gothic: { icon: "#6c7a9e", text: "#7381a3", pip: "#6c7a9e", pipBorder: "#4e5872" },
    noir:   { icon: "#707a93", text: "#778198", pip: "#707a93", pipBorder: "#636b7c" } },
  ministry: { accent: "#9c6b3a",
    gothic: { icon: "#9c6b3a", text: "#a67a4e", pip: "#9c6b3a", pipBorder: "#704d2a" },
    noir:   { icon: "#906e4b", text: "#9b7d5d", pip: "#906e4b", pipBorder: "#736558" } },
  ravnos: { accent: "#d97b2e",
    gothic: { icon: "#d97b2e", text: "#d97b2e", pip: "#d97b2e", pipBorder: "#9c5921" },
    noir:   { icon: "#c3814b", text: "#c3814b", pip: "#c3814b", pipBorder: "#8d6e58" } },
  salubri: { accent: "#d6d2a0",
    gothic: { icon: "#d6d2a0", text: "#d6d2a0", pip: "#d6d2a0", pipBorder: "#9a9773" },
    noir:   { icon: "#d3d1ae", text: "#d3d1ae", pip: "#d3d1ae", pipBorder: "#959689" } },
  tzimisce: { accent: "#9e5a5a",
    gothic: { icon: "#9e5a5a", text: "#ad7373", pip: "#9e5a5a", pipBorder: "#724141" },
    noir:   { icon: "#906060", text: "#a17878", pip: "#906060", pipBorder: "#735e62" } },
  caitiff: { accent: "#d9dbe0",
    gothic: { icon: "#d9dbe0", text: "#d9dbe0", pip: "#d9dbe0", pipBorder: "#9c9ea1" },
    noir:   { icon: "#dadbdf", text: "#dadbdf", pip: "#dadbdf", pipBorder: "#989ba2" } },
  "thin-blood": { accent: "#f2f1ee",
    gothic: { icon: "#f2f1ee", text: "#f2f1ee", pip: "#f2f1ee", pipBorder: "#aeaeab" },
    noir:   { icon: "#f2f1ef", text: "#f2f1ef", pip: "#f2f1ef", pipBorder: "#a4a6aa" } },
} as const satisfies Record<string, {
  accent: string; gothic: ClanStyleColours; noir: ClanStyleColours;
}>;
```

Gothic pip glow: `0 0 4px <accent> at 60% alpha` (the reference look). Noir has no glow.

Derivation: gothic `icon`/`pip` = accent, lifted only if needed to reach 3:1; gothic `text` = accent lifted in 5% steps to 4.5:1; gothic `pipBorder` = icon mixed 28% toward black; glow = `0 0 4px <icon>99`. Noir = accent mixed 30% toward its own grey, lifted to 3.2:1 (`icon`/`pip`) or 4.5:1 (`text`); noir `pipBorder` = icon mixed 50% toward `#565b64`; no glow.

Uniqueness (done 2026-11-24): every clan pair is at least 18 apart by CIE76 distance, enforced by a test, **except** Caitiff `#d9dbe0` (cool ash white) and Thin-blood `#f2f1ee` (warm bone white), which are deliberately colourless and similar (about 9 apart). Changes from the old accents: Brujah `#e2402f` to `#ff5a36` (scarlet, away from Tremere), Ministry `#b58f2e` to `#9c6b3a` (bronze), Salubri `#c7a94a` to `#d6d2a0` (pale gold), Caitiff and Thin-blood to whites. Banu Haqim, Tremere and the rest are unchanged. Closest remaining pairs: Gangrel/Nosferatu 21.9, Ministry/Tzimisce 26.6. Still never rely on colour alone: the clan seal and name always accompany it.

Wired in: `data-clan` plus `data-style` (set from the document `theme` by `useDocumentClan`) select the tokens. `Pips`, `TrackerBoxes` and `HungerDrops` use `--clan-pip` (falling back to `--clan`) and `--pip-glow`. Nothing looks different from before except the new accents until a character's `theme` is `gothic`.

## Clan art
- In the repo today: nothing usable. The reference app's 16 `clan-*.png` files are 121 x 128 raster images from someone else's project; do not reuse them.
- Official source: Paradox's free **World of Darkness assets archive** (logos, clan, faction and dice symbols for V:tM), listed in their Free Content library (`paradoxinteractive.com/games/world-of-darkness/community/free-content`) with a direct file link in their "Assets Update" news post. I did not download it, so its file formats and exact terms are unchecked. A person should download it, open the licence text inside, and confirm it ships vector or transparent single-colour art before anything is committed.
- I found no open-source (MIT, CC0, CC-BY) set of V5 clan symbols. If the official pack is unsuitable, draw original glyphs. Do not use unofficial "vector" sites.
- Where they live: keep Paradox-owned art out of the MIT-licensed code tree (see `DARK-PACK-LEGAL-NOTES.md`), for example in `public/wod-assets/` with its own README, and recolour only through CSS.

## Latency testing (same suites as the functional tests)
Low latency is a tested property. Proposed budgets (my numbers; adjust once measured on the Raspberry Pi and a mid Android phone):
1. **Interaction (Playwright, `phone` and `desktop`):** tapping a pip, tracker box or Hunger drop updates the DOM and storage in under 100 ms (`performance.now()` around the click, or Event Timing / INP), on a character with a full sheet.
2. **Offline (WP9 `offline.spec.ts`):** with `context.setOffline(true)`, reload to interactive in under 1 s with no failed requests.
3. **No-network guard:** after load, fail on any request to another origin (fonts, analytics, CDN).
4. **Bundle budget (CI, after `next build`):** a script reads the build output and fails above a set first-load JS size; any new animation library must justify its weight here.
5. **Lighthouse CI (with the WP9 installability step):** performance 95 or more on a throttled mobile profile, with INP and CLS thresholds.
6. **Style switch:** changing clan or gothic/noir causes no layout shift (layout-shift observer) and finishes within one frame.
Put 1, 2, 3 and 6 in the existing Playwright projects beside the layout tests; 4 and 5 in CI.

## V5 sheet minimum: terms and what is required
Full evidence and confidence labels: `reports/V5 character sheet minimum stats.md` (parent folder). The core book was NOT readable by the researchers, so every creation number is secondary-sourced. Keep them in an editable config table with an "unverified" flag. Definitions are paraphrased; ship no rulebook text or power descriptions. Warn on budgets, never block saving on them (an official pregen has 23 attribute dots).

**Roll-critical (the only fields that block a save):** name; 9 attributes (1-4 at creation, 22 dots; Progeny wrongly allows 0); 27 skills (0-4, templates of 29/26/22 dots); Hunger 0-5 (start 1); Blood Potency 0-10 (stored as a number, effects looked up from one table, Bane Severity derived); Humanity 0-10 (start 7) with Stains; Health max = Stamina + 3 and Willpower max = Composure + Resolve, each with Superficial and Aggravated damage.

| Term | Meaning (own words) | Required? |
|---|---|---|
| Clan | Lineage; fixes 3 in-clan disciplines, a bane and a compulsion. 14 clans plus Caitiff and Thin-blood as choices | Creation-required; free-text fallback |
| Sire | The vampire who made the character; free text | Optional, may be omitted entirely |
| Generation | Distance from the first vampire (4th-16th); a childe is sire's +1; suggests Blood Potency and thin-blood status | Optional, nullable integer |
| Discipline | Power set rated 0-5 dots. Powers have their own level (and amalgam prerequisites). Rituals, ceremonies and Alchemy formulae are separate lists | Creation: 2 dots + 1 dot in two in-clan disciplines, +1 dot from predator type (may be out of clan) |
| Predator type | Feeding style: grants a discipline dot, a specialty, some advantage/flaw dots, sometimes a Humanity change | Creation-required; nullable; off for Thin-blood |
| Advantages | Umbrella for Merits, Backgrounds, Loresheets (needs a `kind` field); 7 dots at creation | Creation; warn only |
| Flaws | Drawbacks, 2 dots at creation (needs an origin tag: budget, predator, clan curse) | Creation; warn only |
| Convictions + Touchstones | 1-3 personal rules, each paired with a Touchstone (a living mortal per most sources) | Creation; optional to display |
| Ambition / Desire | Long-term goal / short-term want, text | Creation; text only |
| Specialty | Free-text focus on a skill (free ones come from Academics, Craft, Performance, Science, one any, one predator) | Creation |
| XP | Total and spent; start 0/15/35 by age, sources conflict | Optional, free numbers |

**Clan-dependent rules to enforce:** each clan may take only its 3 in-clan disciplines at creation (plus the one predator dot, which may be out of clan); Caitiff have none and pick any two; Thin-bloods have Blood Potency 0, no in-clan disciplines, use Thin-blood Alchemy (formulae need their own list: name, level, distillation method) and 1-3 Thin-blood Merits matched by Flaws. Clan table is in the report and must be stored as a data file.

**Progeny gaps (extra keys are allowed everywhere, so add modules without a schema break):** no field for Alchemy formulae, Thin-blood merits/flaws, Backgrounds/Loresheets as kinds, Bane Severity, structured predator grants; `disciplines[]` holds powers not disciplines; `generation` accepts "Fledgling". Do not add a clan-restricted-discipline rule until the clan table is verified against the book.

**Expandable design:** core (above) always on; optional modules switchable per sheet: sire/concept, chronicle/tenets, XP ledger, Resonance, rituals/ceremonies, Alchemy formulae, Loresheets, coterie/haven, combat shortcuts.

## Legal minimum (details in `DARK-PACK-LEGAL-NOTES.md`)
Free and non-commercial. No payments, ads or in-app purchases. Show the Dark Pack logo, the exact copyright notice, and a "not official material" statement in the app. No verbatim rulebook text. Names, dot ratings and ids are fine.

## State and next steps
- Done: WP1-7 (shell, import/export/backup, storage, migrations, Progeny contract, Characters sheet).
- Next, on hold until the user says "start screens": WP8 screens (Powers, Story, Advance, Combat), then WP9 PWA, then WP10 publish (needs explicit go-ahead).
- New work from this brief: add the style and clan token layer (above), pick clan art, add the Dark Pack notice to the app footer or About screen, then continue WP8 using these tokens.
