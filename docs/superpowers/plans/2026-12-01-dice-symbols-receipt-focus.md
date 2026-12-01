# Dice Symbols and Receipt Focus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An optional dice-symbol view for receipts, using the Dark Pack dice symbols (switch in a new Settings card on
More), and receipts where tapping focuses exactly one entry in full.

**Architecture:** The four dice PNGs are traced into single-colour SVG stencils (same method as the clan art) and shown
as CSS masks filled white or red. A pure `dieFace()` decides which symbol a die shows, a per-device store
(`kk.diceSymbols`) switches the view, and one `dsym` class on the app root restyles every `.t` tile. Receipt focus is
one id held by the shell, defaulting to the newest entry, and shared with the phone block on Core through
`PageProps`.

**Tech Stack:** Next 16 (static export), React 19 with React Compiler, Vitest + Testing Library, Playwright, sharp +
potrace (already dev dependencies).

**Spec:** `docs/superpowers/specs/2026-12-01-dice-symbols-receipt-focus-design.md`

## Global Constraints

- Test first: the failing test, watch it fail, then the code. `npm run check` and `npm run test:e2e` green before each commit.
- React Compiler: no `ref.current` writes in render; no storage reads in render (use `useSyncExternalStore` like `use-receipts-open.ts`).
- Every public URL goes through `withBase()` (`src/lib/base-path.ts`).
- Dice art is Paradox's, used under the Dark Pack: it lives only in `public/dice-art/` with a not-MIT README; sources stay in the git-ignored `assets/dark-pack/`.
- Colours: symbol red `#c03f3f` (sampled from `MessyCrit.png`); off-white body `#ece6da`; black body `#0a0a0c` with a thin grey edge (`var(--grey)`). No glow on symbol dice.
- Faces: normal 1–5 blank, 6–9 `success`, 10 `crit`; Hunger 1 `bestial`, 2–5 blank, 6–9 `success` (red), 10 `messy`; Rouse 1–5 blank, 6–10 `success`.
- Switch label exactly **"Toggle Dice Symbols"**; card title exactly **"Settings"**, placed directly above the "Dark Pack" card.
- The setting is per device: `localStorage["kk.diceSymbols"]` is `"on"` | `"off"`, off when unset or unreadable.
- At most one receipt is focused; a new command's receipt becomes the focus; Up/Down stay with the command line.
- Don't bump the app version or push; the owner decides both.

## Review Focus

1. **`undo` removes the focused newest receipt:** focus falls to the new newest entry, with no blank list and no crash. (Task 5 test.)
2. **`clear` while an old receipt is focused, then a new roll:** the new roll is focused. (Task 5 test.)
3. **Willpower with symbols on:** the die numbers under normal dice stay visible, and the dice `aria-label` still gives the numbers. (Task 4 test.)
4. **Pages build (`/Kindred-Keeper` base):** the mask URLs carry the base path. (Task 2 test.)
5. **Storage blocked:** the switch still flips for the session and nothing throws. (Task 3 test.)

---

### Task 1: Dice art (trace, publish, precache)

**Files:**
- Create: `scripts/trace-dice-art.mjs`, `public/dice-art/{success,crit,messy,bestial}.svg`, `public/dice-art/README.md`
- Modify: `scripts/build-sw.mjs` (`precacheList`), `assets/dark-pack/README.md` (git-ignored, local only), `docs/DARK-PACK-LEGAL-NOTES.md` (replace list)
- Test: `tests/unit/pwa/build-sw.test.ts`

**Interfaces:**
- Produces: `/dice-art/success.svg`, `/dice-art/crit.svg`, `/dice-art/messy.svg`, `/dice-art/bestial.svg`: black shapes on transparent, viewBox only (no width/height), for use as masks.

- [ ] **Step 1: Extract the sources.** From `assets/dark-pack/wod-pack/WoD-Logos-and-Symbols.zip`, copy `Vampire Symbols/Vampire Dice Symbols/{Success,Crit,MessyCrit,BestialFail}.png` into `assets/dark-pack/dice/` as `success.png`, `crit.png`, `messy.png`, `bestial.png`. Add a `dice/` line to that folder's README layout list.
- [ ] **Step 2: Write the failing test** in `build-sw.test.ts`, following the file's existing temp-`out/` pattern: with `out/dice-art/success.svg` present, `precacheList(out, "")` contains `"/dice-art/success.svg"`.
- [ ] **Step 3: Run** `npx vitest run tests/unit/pwa/build-sw.test.ts`. Expected: FAIL (missing URL).
- [ ] **Step 4: Add** `...inDir("dice-art", (u) => u.endsWith(".svg"))` to `precacheList`, with a one-line comment (small, needed offline for every roll).
- [ ] **Step 5: Run** the same test. Expected: PASS.
- [ ] **Step 6: Write `scripts/trace-dice-art.mjs`.** Same shape as `trace-clan-art.mjs`: trim, flatten on white, greyscale, potrace with `threshold: 128`, `turdSize: 8`, the `scalable()` viewBox fix. Read `assets/dark-pack/dice/*.png` and write `public/dice-art/<name>.svg`. No metrics file. The coloured PNGs (red ones) must trace as solid shapes: threshold on luminance after flatten works because `#c03f3f` is darker than 128. Check this by viewing the output.
- [ ] **Step 7: Run** `node scripts/trace-dice-art.mjs`, then open each SVG (or render it with sharp) and confirm a clean single-colour silhouette. MessyCrit's fangs and Crit's stars must survive.
- [ ] **Step 8: Write the README** `public/dice-art/README.md`: copy `public/clan-art/README.md`'s wording, adapted to "dice symbols". Add a row to the replace table in `DARK-PACK-LEGAL-NOTES.md`.
- [ ] **Step 9: Commit** `feat: dice symbols traced from the Dark Pack (not yet shown)`.

### Task 2: `dieFace` and the art variables

**Files:**
- Create: `src/lib/dice-art.ts`
- Test: `tests/unit/dice-art.test.ts`

**Interfaces:**
- Produces:
  - `type DieFace = "blank" | "success" | "crit" | "messy" | "bestial"`
  - `dieFace(value: number, hunger: boolean): DieFace`
  - `rouseFace(value: number): DieFace` (`"success"` for 6+, else `"blank"`)
  - `diceArtVars(): Record<"--die-success" | "--die-crit" | "--die-messy" | "--die-bestial", string>`, each `url("<withBase('/dice-art/<face>.svg')>")`

- [ ] **Step 1: Write the failing tests.**
  - `dieFace` table: `(1,false)→blank`, `(5,false)→blank`, `(6,false)→success`, `(9,false)→success`, `(10,false)→crit`, `(1,true)→bestial`, `(2,true)→blank`, `(5,true)→blank`, `(6,true)→success`, `(10,true)→messy`.
  - `rouseFace`: `5→blank`, `6→success`, `10→success`.
  - `diceArtVars()["--die-crit"]` is `url("/dice-art/crit.svg")`. With `NEXT_PUBLIC_BASE_PATH` stubbed to `/Kindred-Keeper` (follow `tests/unit/base-path.test.ts`'s stubbing), it is `url("/Kindred-Keeper/dice-art/crit.svg")`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/dice-art.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the three functions in `src/lib/dice-art.ts`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat: dieFace picks the dice symbol for a die`.

### Task 3: The setting and the Settings card

**Files:**
- Create: `src/components/neon/use-dice-symbols.ts`
- Modify: `src/components/neon/pages/more-page.tsx` (new card before `<Card title="Dark Pack">`)
- Test: `tests/unit/neon/advance-more.test.tsx`

**Interfaces:**
- Produces: `useDiceSymbols(): { on: boolean; toggle(): void }`. It is a module store copied from `use-receipts-open.ts` (`useSyncExternalStore`, server snapshot `false`), with key `"kk.diceSymbols"`, values `"on"`/`"off"`, and off when unset or unreadable.

- [ ] **Step 1: Write the failing tests** (on the More page, rendered as the file already does):
  - A card headed "Settings" comes directly before the "Dark Pack" card (compare the headings' DOM order).
  - `getByRole("switch", { name: "Toggle Dice Symbols" })` starts with `aria-checked="false"`. Clicking it gives `"true"` and `localStorage.getItem("kk.diceSymbols") === "on"`, and the hint text changes.
  - With `"on"` already stored, it renders checked.
  - With `localStorage.setItem` stubbed to throw, clicking still flips `aria-checked` and nothing throws.
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/advance-more.test.tsx`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the hook. Then add the card: `<Card title="Settings" className="s12">` with `<button type="button" role="switch" aria-checked={on} className="sw" onClick={toggle}>Toggle Dice Symbols</button>` and a `<p className="hint">`. Hint wording, own words: on → "On: receipts show dice symbols. Normal dice are black with white symbols; Hunger dice are off-white with red ones. Blank faces are failures." Off → "Off: receipts show dice as numbers." Add a small `.sw` switch style in `neon.css` (a pill track with a knob that moves when `[aria-checked=true]`, accent coloured when on).
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** `feat: Settings card on More with the dice symbols switch`.

### Task 4: Symbols on the dice

**Files:**
- Modify: `src/components/neon/receipt.tsx` (`Tile`, Rouse tiles), `src/components/neon/neon-shell.tsx` (root `.app` element), `src/app/neon.css`
- Test: `tests/unit/neon/shell.test.tsx`

**Interfaces:**
- Consumes: `dieFace`, `rouseFace`, `diceArtVars` (Task 2); `useDiceSymbols` (Task 3).
- Produces: every receipt tile carries `data-face={DieFace}`. The `.app` root gets the class `dsym` when on, and always the `diceArtVars()` style.

- [ ] **Step 1: Write the failing tests** (in `shell.test.tsx`, with `rollD10` seeded the way the file already controls dice):
  - With `kk.diceSymbols` = `"on"` and a roll giving normal 10, 6, 3 and Hunger 1, 10: the tiles' `data-face` values are `crit, success, blank, bestial, messy`, and the app root has class `dsym`.
  - With the setting off, the root lacks `dsym` and the tiles still show their numbers as text.
  - With it on, after `dex + stealth` then `willpower 1`: the normal tiles still contain their `<small>` numbers 1…n, and the tiles' `aria-label` still lists the values ("1 is …").
  - A `rouse` receipt's tiles carry `data-face` from `rouseFace`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/shell.test.tsx`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `Tile` adds `data-face={dieFace(d.value, d.hunger)}`, and Rouse tiles add `data-face={rouseFace(d)}`. The value text stays in the DOM. Wrap it in `<span className="tv">` so CSS can hide it under `.dsym`. In the shell, read `useDiceSymbols()` and add `dsym` plus `style={diceArtVars()}` to the `.app` div. CSS under `.dsym`:
  - `.t` gets body `#0a0a0c` and edge `var(--grey)`, with no `box-shadow`.
  - `.t.h` gets body `#ece6da`, edge `#ece6da` and no shadow.
  - `.tv` is hidden.
  - `.t[data-face]:not([data-face=blank])::before` is a mask (`var(--die-<face>)`, centre/contain, about 70% of the tile) filled `#fff`, or `#c03f3f` under `.t.h`.
  - Drop the `.ten`/`.one` `::after` badges.
  - Keep the `.t.s` dashed outline.
  - The preview's `?` tiles have no `data-face`, so only their bodies change.
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Look at it.** Run `npm run dev`, switch the setting on, roll `dex + stealth`, `rouse` and a Hunger 3+ pool. Check both columns and a phone width. Each symbol should read clearly at 34 px.
- [ ] **Step 6: Commit** `feat: receipts show Dark Pack dice symbols when the setting is on`.

### Task 5: Receipt focus

**Files:**
- Create: `src/components/neon/use-receipt-focus.ts`, `src/components/neon/receipt-list.tsx`
- Modify: `src/components/neon/neon-shell.tsx` (side column list), `src/components/neon/pages/core-page.tsx` (phone block), `src/components/neon/page-parts.tsx` (`PageProps`), `src/components/neon/receipt.tsx` (`Receipt` heading as a button), `src/components/neon/AGENTS.md`
- Test: `tests/unit/neon/receipt-focus.test.tsx`

**Interfaces:**
- Produces:
  - `useReceiptFocus(entries: TimedEntry[]): { id: number | null; set(id: number | null): void }`. It holds `{ newest, choice }` in `useState`. The focused id is `choice` while `entries[0]?.id === newest`; otherwise it is `entries[0]?.id ?? null`, so a new entry, `undo` or `clear` resets focus to the newest. `set(id)` stores `{ newest: entries[0]?.id, choice: id }`. No effects; this is pure derivation.
  - `PageProps.focus: { id: number | null; set(id: number | null): void }`
  - `ReceiptList({ entries, focus, limit, freshId }: { entries: TimedEntry[]; focus: PageProps["focus"]; limit: number; freshId?: number })`, which renders `entries.slice(0, limit)`:
    - the focused entry as `<Receipt e onDismiss={() => focus.set(null)} fresh={e.id === freshId} />`
    - every other entry as `<button type="button" className="mini-b" aria-expanded={false} onClick={() => focus.set(e.id)}><MiniReceipt e /></button>`
  - `Receipt` gains an optional `onDismiss?: () => void`. When it is set, the `rc-top` heading row is a `<button aria-expanded="true">` that calls it. A `set` receipt (no heading) gets the same button around its body.

- [ ] **Step 1: Write the failing tests** (render `<NeonShell />`, run commands through the input as `shell.test.tsx` does, scope to the "Roll results" complementary):
  - After three rolls, exactly one `article.rc` is shown, and it is No.0003. Two mini buttons have `aria-expanded="false"`.
  - Clicking the No.0001 mini makes No.0001 the only `article.rc`, and No.0003 becomes a mini.
  - Clicking the focused receipt's heading leaves zero `article.rc` and three minis.
  - With No.0001 focused, running a new roll makes No.0004 the focus.
  - With No.0001 focused, `undo` then `clear` then a roll: the new roll is focused and nothing throws. Also with No.0003 focused, `undo` focuses No.0002.
  - On the phone block on Core (`section[aria-label="Latest receipts"]`), tapping a mini focuses it there and in the side column (shared state), and that block shows at most 4 entries.
  - `ArrowUp` in the command line still recalls the last command (existing test keeps passing).
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/receipt-focus.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the hook and `ReceiptList`. In the shell, call `useReceiptFocus(log.entries)`, pass `focus` in the page props, and replace the side column's latest + "Earlier" block with `<ReceiptList entries={log.entries} focus={focus} limit={10} freshId={log.entries[0]?.id} />`. Drop the "Earlier" `h3`. Core's open block uses `limit={4}`. The folded views keep their single `MiniReceipt` of the newest entry, unchanged. CSS: `.mini-b` resets button styles (full width, left aligned, `cursor:pointer`, a hover/focus-visible edge in `var(--accent)`), and the heading button inherits `.rc-top`'s layout.
- [ ] **Step 4: Run** `npx vitest run tests/unit/neon`. Expected: all PASS. Fix any older shell or Core tests that relied on the "Earlier" heading or the old structure. Change only selectors, never what they assert about behaviour.
- [ ] **Step 5: Update** `src/components/neon/AGENTS.md`: add the new files to the table and note "one focused receipt; new commands take focus".
- [ ] **Step 6: Commit** `feat: tap a receipt to focus it; one in focus, new commands take focus`.

### Task 6: Browser tests, baselines, docs

**Files:**
- Modify: `tests/e2e/neon.spec.ts`, `tests/e2e/offline.spec.ts`, `tests/e2e/visual.spec.ts-snapshots/*` (regenerated), `docs/ROADMAP.md` (Done), `docs/HANDOFF.md`, `AGENTS.md` ("What is done" bullets), `docs/AGENT-CONTEXT.md` (if it describes the receipts column)

- [ ] **Step 1: Add e2e tests.**
  - In `neon.spec.ts`: turn the switch on in More, roll, and expect a `.dsym .t[data-face]` tile whose computed `mask-image` (or `-webkit-mask-image`) on `::before` contains `dice-art/`. Also tap an earlier mini receipt and expect it expanded.
  - In `offline.spec.ts`: add `/dice-art/success.svg` to what it expects cached.
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: the new tests pass. Visual tests fail only where the receipts column changed (the "Earlier" heading and the mini buttons).
- [ ] **Step 3: Regenerate** the changed baselines with `npx playwright test tests/e2e/visual.spec.ts --update-snapshots`, and look at each new image before keeping it.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`. Expected: both green.
- [ ] **Step 5: Update the docs** (Done entries, the two features in plain words, the not-MIT dice art folder in the Dark Pack section of `AGENTS.md`'s "Rules that bite").
- [ ] **Step 6: Commit** `docs: dice symbols and receipt focus`.
