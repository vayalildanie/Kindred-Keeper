# YAML character format, part 2 (app on YAML, Neon Nocturne screens) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app stores characters as YAML text, edits the tracked values through the part 1 editor, rolls from a command line with a dice preview, and shows five Neon Nocturne pages (Core, Powers, Story, Advance, More); the Progeny code is removed.

**Architecture:** New modules are built beside the old ones (Tasks 1-6), the app switches to a new shell in one task (Task 7), the pages are filled in (Tasks 8-10), and the Progeny code and old screens are deleted last (Task 11), with e2e tests updated (Task 12). Storage holds the YAML text; the parsed `Sheet` from `readSheet` drives the screens; every change goes text → `src/lib/sheet/edit.ts` → `readSheet` → save.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` before touching Next APIs), React 19, Tailwind 4, Vitest + Testing Library, Playwright. Part 1 library: `src/lib/sheet/` (`readSheet`, `setTracked`, `setTrack`, `setTrackMax`, `setTrait`, `ensureId`, `matchImport`, `asNewCopy`).

**Spec:** `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md` (approved 2026-11-29), sections "Saving without damage", "Editing by hand", "Matching a re-imported file", "Screens in this package", "Visual design".

**Visual reference:** `docs/mockups/e4-neon.html` (built) and its source `docs/mockups/src/e4-neon.html` + `docs/mockups/src/engine.js`. Port the look and the command behaviour from these; do not import them.

## Global Constraints

- Fully local: no network requests at runtime, no web fonts. Fonts become system stacks: sans `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; sign `"Bahnschrift", "DIN Alternate", "Arial Narrow", "Roboto Condensed", system-ui, sans-serif`; mono `ui-monospace, "Cascadia Mono", Consolas, monospace`.
- Gothic clan glow only; no noir style, no style setting. A `style:` key in a file is an extra section.
- Desktop ≥ 900px: command bar across the top, page rail on the left, receipts column on the right. Phone < 760px: floating command pill above bottom page tabs. 760-899px: rail collapses to icons, receipts move under the page. No horizontal scroll at 360px. Phone touch targets ≥ 40px.
- Transitions ≤ 150ms, opacity/transform/colour only; none under `prefers-reduced-motion`. No `filter: blur`, no `backdrop-filter`, no animated shadows.
- Dice preview: while typing or after tapping a chip that fills the input, a toast shows the pool split into normal and Hunger dice, Hunger dice marked as able to make a critical messy or a failure bestial; an unrecognised command shows no toast; on send it fades (≤ 150ms, opacity) and the receipt appears; on phone it never covers the input; one-tap chips that run immediately flash the pool for 900ms.
- Edits never rewrite the writer's text beyond the touched value (part 1 editor only). Export downloads the stored text unchanged.
- Storage keys: `kk.sheet.index`, `kk.sheet.<uuid>`, `kk.sheet.active`, `kk.locked` (kept). Old `kk.doc.*`, `kk.characters`, `kk.active`, `kk.rolllog.*` are legacy.
- Import: "cannot open" shows the message with its line and stores nothing; warnings are listed after a successful import; option B matching with the "Same character renamed, or a new one?" question.
- Read-only sections carry the marker "From your file" and the hint "To change these: Export, edit in a text editor, Import."
- Dark Pack notice: `CREDITS.darkPack.text` from `src/config/site.ts`, verbatim, plus a "Dark Pack logo" placeholder box.
- Clan colours: the existing 16 accents in `src/lib/clans.ts`; contrast rules in `tests/unit/clans.test.ts` stay.

## Review Focus

1. **Storage full or unavailable mid-play** (private mode, quota): a tap must still update the screen and show "Not saved — storage unavailable", never throw. Test in Task 4.
2. **Importing a file that opens but whose name collides with another character** (different id): must store a second character, not replace. Test in Task 3.
3. **A command typed with an ambiguous or unknown trait** (`d + s`, `dex + hacking`): an error receipt naming the problem, no roll, no preview toast. Test in Task 5.
4. **Damage beyond the track** (`dmg 9` on a 5-box Health): superficial overflow turns into aggravated, never exceeds max, and the file stays openable. Test in Task 6.
5. **Old Progeny data on first load**: the notice offers the JSON download and nothing else touches those keys until dismissed. Test in Task 2 and Task 10.

---

## File structure

| File | Responsibility |
|---|---|
| `src/lib/clans.ts`, `src/lib/clan-css.ts`, `scripts/gen-clan-css.ts`, `src/app/globals.css` | Gothic-only clan tokens incl. glow; `clanCssKey(sheetKey)` |
| `src/lib/storage/sheets.ts` | YAML text storage, index, active key, lock, legacy Progeny entries |
| `src/lib/sheet/import-file.ts` | Import decision (error / stored / ask), rename answer, export file name |
| `src/lib/character/use-active-sheet.ts` | React store for the active character: text, sheet, warnings, actions |
| `src/lib/rules/command.ts` | Parse a typed command; plan a pool for the preview |
| `src/lib/rules/run-command.ts` | Execute a parsed command → log entry + tracked-value edits; damage overflow |
| `src/components/neon/*` | Shell, command bar, receipts, dice preview, pages |
| `src/app/neon.css` | Neon styles ported from the mock-up (imported by `globals.css`) |

---

### Task 1: Gothic-only clan tokens with glow

**Files:** Modify `src/lib/clans.ts`, `src/lib/clan-css.ts`, `src/app/globals.css` (regenerate with `npm run gen:clans`); Test `tests/unit/clans.test.ts`, `tests/unit/tokens.test.ts`

**Interfaces:**
- Produces: CSS per clan `[data-clan="<key>"] { --clan; --clan-text; --clan-fg; --clan-pip; --clan-pip-border; --clan-soft; --glow; --glow-lg; --glow-text }` with `--glow: 0 0 4px <a>99`, `--glow-lg: 0 0 14px <a>66, 0 0 3px <a>aa`, `--glow-text: 0 0 6px <a>aa`, `--clan-soft: <a>22` (values from `docs/mockups/src/engine.js` `applyClan`); no `[data-style]` selectors. `clanCssKey(sheetKey: string | null): ClanKey | null` maps part 1 keys (`banu_haqim`, `thin_blood`) to CSS keys (`banu-haqim`, `thin-blood`).
- Removes: `CLAN_STYLES`, `ClanStyle`, `STYLE_BACKGROUND`, `styleOf`, the noir branch of `deriveClanStyle` (rename to `deriveClanColours(accent)`). Keep the existing call sites compiling until Task 11 by leaving `useDocumentClan(clan, style?)` accepting and ignoring `style`.

- [ ] **Step 1: Update the tests first**: `clans.test.ts` asserts every clan's `--clan-text` and `--clan-pip` keep ≥ 4.5:1 / ≥ 3:1 contrast on `--surface` (existing rules, gothic only), that the generated CSS has no `data-style` and contains `--glow-lg: 0 0 14px #e0518f66, 0 0 3px #e0518faa` for toreador, and `clanCssKey("banu_haqim") === "banu-haqim"`, `clanCssKey("thin_blood") === "thin-blood"`, `clanCssKey(null) === null`, `clanCssKey("nope") === null`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/clans.test.ts tests/unit/tokens.test.ts`. Expected: FAIL on the new assertions.
- [ ] **Step 3: Implement**, then `npm run gen:clans`.
- [ ] **Step 4: Run** the same tests, then `npm test`. Expected: PASS (old screens still render; they only lose noir).
- [ ] **Step 5: Commit** `feat(theme): gothic-only clan tokens with glow`

### Task 2: YAML text storage

**Files:** Create `src/lib/storage/sheets.ts`; Test `tests/unit/storage/sheets.test.ts`. Do not touch `src/lib/storage/characters.ts` (deleted in Task 11).

**Interfaces:**
```ts
export type StorageFailure = "quota" | "unavailable";
export type SaveResult = { ok: true } | { ok: false; reason: StorageFailure };
export interface SheetSummary { storageKey: string; id: string; name: string; readable: boolean }
export function listSheets(): SheetSummary[];                    // index order
export function loadText(storageKey: string): string | null;
export function saveText(storageKey: string, text: string): SaveResult; // updates index name+id from readSheet; throws Error("refusing to store a file that does not open") for text readSheet rejects
export function createSheet(text: string): string;              // ensureId first; returns new storage key `kk.sheet.<uuid>`; throws StorageError(reason) on failure
export function removeSheet(storageKey: string): void;          // also clears active if it pointed here
export function getActiveKey(): string | null;                  // null if not in the index
export function setActiveKey(storageKey: string): void;
export function getLocked(): boolean; export function setLocked(locked: boolean): void; // kk.locked, unchanged format
export interface LegacyEntry { key: string; name: string; json: string }
export function legacyEntries(): LegacyEntry[];                  // kk.doc.* with name from kk.characters (or "Unnamed")
export function clearLegacy(): void;                            // removes kk.doc.*, kk.characters, kk.active, kk.rolllog.*
export class StorageError extends Error { readonly reason: StorageFailure }
```
Reuse the private `store/read/write/remove/isQuota` helpers by copying them from `characters.ts` (that file is deleted in Task 11).

- [ ] **Step 1: Write failing tests**: create → list shows `{ name, id: /^kk-/, readable: true }`; `loadText` returns the text with the added id and the writer's comments; saving renamed text updates the index name; `saveText` of text that does not open throws; quota error (stub `localStorage.setItem` to throw `QuotaExceededError`) gives `{ ok: false, reason: "quota" }` and `createSheet` throws `StorageError` leaving no half-written entry; `removeSheet` clears the active key; `legacyEntries` returns the stored JSON untouched and `clearLegacy` removes exactly the legacy keys (a `kk.sheet.*` and `kk.locked` survive).
- [ ] **Step 2: Run** `npx vitest run tests/unit/storage/sheets.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(storage): store characters as YAML text`

### Task 3: Import and export decisions

**Files:** Create `src/lib/sheet/import-file.ts`; Test `tests/unit/sheet/import-file.test.ts`

**Interfaces:**
```ts
export type ImportResult =
  | { kind: "error"; message: string; line: number | null }
  | { kind: "stored"; storageKey: string; replaced: boolean; warnings: Warning[] }
  | { kind: "ask-renamed"; storageKey: string; oldName: string; newName: string; text: string; warnings: Warning[] };
export function importText(text: string): ImportResult;          // uses readSheet, matchImport(listSheets()), createSheet/saveText
export function answerRenamed(pending: Extract<ImportResult, { kind: "ask-renamed" }>, answer: "renamed" | "new"): ImportResult; // "renamed" saves over storageKey; "new" stores asNewCopy(text)
export function exportFile(text: string, name: string): { filename: string; text: string }; // filename: lowercase, non [a-z0-9] runs → "-", trimmed, + ".yaml"; "character.yaml" if empty
```
`replace` keeps the stored key; "stored" from "new" uses `ensureId` (unknown id kept). Storage errors become `{ kind: "error", message: "Couldn't save: storage is full" | "Couldn't save: storage unavailable", line: null }`.

- [ ] **Step 1: Write failing tests**: invalid YAML → error with line, nothing stored; new file → stored, `replaced: false`, warnings passed through; same id + same name → `replaced: true`, same key, text replaced exactly; same id + new name → ask; `answerRenamed(…, "renamed")` replaces; `"new"` adds a second character with a different id; **Review Focus 2**: same name, different id → a second character; `exportFile(text, "Marguerite Vale")` → `marguerite-vale.yaml` with text byte-identical; `exportFile(t, "  ")` → `character.yaml`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/import-file.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): import with id matching, export by name`

### Task 4: Active character store

**Files:** Create `src/lib/character/use-active-sheet.ts`; Test `tests/unit/character/use-active-sheet.test.ts`. Follow the pattern of `use-active-character.ts` (one external store per hook, `useSyncExternalStore`, null server snapshot, synchronous saves).

**Interfaces:**
```ts
export type SaveState = "saved" | "unsaved";
export interface SheetActions {
  setTrait(group: "attributes" | "skills", key: string, value: number): void;
  setHunger(value: number): void;
  setTrack(track: "health" | "willpower", counts: { superficial: number; aggravated: number }): void;
  setTrackMax(track: "health" | "willpower", max: number): void;
  setHumanity(rating: number): void;        // also clamps stains to 10 - rating via setTracked
  setStains(stains: number): void;
  setXpEarned(earned: number): void;
  applyText(text: string): void;            // for command results (Task 6) and imports of the active character
  setLocked(locked: boolean): void;
  switchTo(storageKey: string): boolean;
  reload(): void;
}
export interface ActiveSheet { storageKey: string | null; text: string; sheet: Sheet; warnings: Warning[]; locked: boolean; saveState: SaveState; actions: SheetActions }
export function useActiveSheet(): ActiveSheet | null;
export const STARTER_TEXT: string; // "name: New character\nclan: Caitiff\n" — used when storage has no character
```
Every action: new text from the part 1 editor → `readSheet` (must be ok) → `saveText`; on `{ ok: false }` keep the new text in memory with `saveState: "unsaved"`; a later successful save clears it. Values are clamped before editing (Hunger 0-5, Humanity 0-10, stains 0..10-rating, max 1-30, damage via the track's max).

- [ ] **Step 1: Write failing tests** (render the hook with Testing Library's `renderHook`): first load with empty storage creates the starter character and makes it active; `setHunger(3)` changes `sheet.tracking.hunger` and the stored text contains `hunger: 3` with the rest of the text unchanged; `setTrait("attributes","stamina",4)` raises a derived Health max; `setHumanity(9)` with 2 stains leaves 1 stain; `switchTo` an unknown key returns false; **Review Focus 1**: with `setItem` throwing, `setHunger(2)` updates `sheet` and sets `saveState: "unsaved"`, no throw; `locked` persists via `kk.locked`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/character/use-active-sheet.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(character): active YAML character store`

### Task 5: Command parsing and pool preview

**Files:** Create `src/lib/rules/command.ts`; Test `tests/unit/rules/command.test.ts`

**Interfaces:**
```ts
export type Command =
  | { kind: "roll"; pool: number; parts: { label: string; n: number }[]; difficulty: number | null }
  | { kind: "rouse"; count: number }                       // 1-3
  | { kind: "reroll" }
  | { kind: "hunger"; set?: number; delta?: number }
  | { kind: "feed"; amount: number }                       // lowers Hunger, default 1
  | { kind: "damage" | "heal"; track: "health" | "willpower"; type: "superficial" | "aggravated"; amount: number }
  | { kind: "stain"; delta: number }                       // default +1
  | { kind: "humanity"; set: number }
  | { kind: "xp"; delta: number }
  | { kind: "help" } | { kind: "clear" }
  | { kind: "error"; message: string };
export function parseCommand(input: string, sheet: Sheet): Command | null;   // null for blank input
export interface PoolPlan { total: number; normal: number; hunger: number; parts: string[]; difficulty: number | null }
export function planPool(input: string, sheet: Sheet): PoolPlan | null;      // null unless parseCommand gives a roll
export function quickPools(sheet: Sheet): { label: string; command: string }[]; // 4 chips: highest attribute+skill pairs (port engine.js quickPools)
export const HELP_LINES: readonly string[];
```
Grammar ported from `docs/mockups/src/engine.js` (`resolve`, `parsePool`, `exec`): terms joined by `+`/`-`; a term is a number, or an attribute, skill or discipline name matched exactly or by unique prefix, case- and space-insensitive (`animal ken`, `ani`); `diff N`, `vs N`, `dc N` at the end set difficulty; pool is at least 1. `rouse [n]`, `reroll`, `hunger N|+N|-N`, `feed [n]`, `dmg|damage N [sup|agg] [hp|wp]` (defaults sup, hp), `heal N [sup|agg] [hp|wp]`, `stain [±N]`, `humanity N`, `xp +N`, `help`/`?`, `clear`. A leading `/` is ignored. `hunger` in a plan is `min(sheet.tracking.hunger, total)`.

- [ ] **Step 1: Write failing tests** with the full-toreador fixture sheet (`schema/sheet-fixtures/full-toreador/input.yaml` via `readSheet`): `dex + stealth diff 3` → roll pool 5 (Dexterity 3 + Stealth 2), difficulty 3, parts labels `["Dexterity 3","Stealth 2"]`; `cha+pers+1 vs 4` → 8; `presence + cha` uses the discipline (2) → 6; `6` → 6; `dex - 5` → pool 1; **Review Focus 3**: `d + s` → error mentioning both candidates; `dex + hacking` → error `I don't know "hacking"`; `rouse 2`, `reroll`, `hunger +1`, `feed`, `dmg 2 agg wp`, `heal 1`, `stain`, `stain -1`, `humanity 6`, `xp +3`, `help`, `/clear` parse as listed; `planPool("dex + stealth", sheet)` → `{ total: 5, normal: 3, hunger: 2, … }` (Hunger 2); `planPool("rouse", sheet)` and `planPool("dex + hack", sheet)` → null; `quickPools` returns 4 entries whose commands all parse as rolls.
- [ ] **Step 2: Run** `npx vitest run tests/unit/rules/command.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(rules): command line parsing and pool preview`

### Task 6: Running commands

**Files:** Create `src/lib/rules/run-command.ts`; Test `tests/unit/rules/run-command.test.ts`

**Interfaces:**
```ts
export interface LogEntry {
  id: number; input: string; kind: "roll" | "rouse" | "set" | "help" | "error";
  text: string;                                  // one-line summary
  roll?: Roll; summary?: ReturnType<typeof summarizeRoll>; parts?: string[]; // rolls only (from src/lib/rules/dice.ts)
  rouse?: { dice: number[]; hungerBefore: number; hungerAfter: number };
  lines?: readonly string[];                     // help
}
export interface RunResult { entry: Omit<LogEntry, "id">; text?: string; clearLog?: boolean } // text: new YAML when tracked values change
export function runCommand(cmd: Command, input: string, ctx: { text: string; sheet: Sheet; lastRoll: Roll | null; rng?: Rng }): RunResult;
export function applyDamage(t: Track, type: "superficial" | "aggravated", amount: number): { superficial: number; aggravated: number };
export function applyHeal(t: Track, type: "superficial" | "aggravated", amount: number): { superficial: number; aggravated: number };
```
Rolls use `newRoll(pool, min(hunger, pool), difficulty ?? 0)` and `summarizeRoll`; `reroll` uses `rerollWillpower(lastRoll)`, costs 1 superficial Willpower via `applyDamage`, and is an error when there is no last roll or it was already re-rolled. Rouse: `count` d10s, each 1-5 raises Hunger by 1 (max 5); at Hunger 5 a failed Rouse reports "Hunger 5: frenzy risk". All tracked changes go through part 1 `setTracked`/`setTrack` on `ctx.text`. `applyDamage` superficial: fill empty boxes, then each remaining point turns a superficial box into aggravated (never above max). `applyHeal` removes the given type, never below 0.

- [ ] **Step 1: Write failing tests** with a seeded `rng` (sequence function): a roll entry has `roll.dice` split by Hunger and the summary outcome; `reroll` without a roll → error entry, no `text`; `reroll` after a roll → `text` with Willpower superficial +1; `rouse` with rng 3 → Hunger +1 in `text`, with rng 8 → no `text`; **Review Focus 4**: `applyDamage({max:5,superficial:3,aggravated:0},"superficial",4)` → `{superficial:3,aggravated:2}` and `…,9)` → `{superficial:0,aggravated:5}`; `dmg 9` on the fixture → `readSheet(result.text)` ok and Health aggravated 5; `heal 2` lowers superficial; `xp +3` raises earned; `clear` → `clearLog: true`; `help` → lines = `HELP_LINES`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/rules/run-command.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(rules): run commands against the YAML character`

### Task 7: Neon shell, command bar, receipts, dice preview

**Files:** Create `src/app/neon.css` (import from `globals.css`), `src/components/neon/neon-shell.tsx`, `page-rail.tsx`, `command-bar.tsx`, `receipt.tsx`, `dice-preview.tsx`, `use-roll-log.ts`; Modify `src/app/page.tsx` (render `NeonShell`), `src/app/layout.tsx` (drop `next/font`, system stacks, keep `RegisterSw`, `themeColor` `#07080a`); Test `tests/unit/neon/shell.test.tsx`, `command-bar.test.tsx`, `dice-preview.test.tsx`.

**Interfaces:**
- `NeonShell()` uses `useActiveSheet()`; sets `data-clan` on `<html>` from `clanCssKey(sheet.clan.key)` (reuse `useDocumentClan`); state `page: "core" | "powers" | "story" | "advance" | "more"`; renders the rail/tabs (`aria-current="page"` on the active one), the command bar, the receipts column (desktop) and the page. Pages are stubs in this task (`<h2>` with the page name) except they must exist as components in `src/components/neon/pages/*.tsx` that Tasks 8-10 fill.
- `useRollLog()` → `{ entries: LogEntry[]; lastRoll: Roll | null; run(input: string): void }` — in memory, newest first, 60 max; `run` = `parseCommand` → `runCommand` → `actions.applyText(text)` when `text` is set.
- `CommandBar({ onRun, sheet, chips })`: `<input aria-label="Command line for rolls and commands">`, Enter runs, ArrowUp/ArrowDown walk history, Tab completes the trait prefix, `/` anywhere (outside inputs) focuses it, Escape blurs; chips from `quickPools` + Rouse fill-and-run.
- `DicePreview({ plan, flash })`: `role="status"`, visible class only when `plan` is non-null; normal tiles then Hunger tiles with a "!" badge; the text "N Hunger dice (!): a 10 can make a critical messy, a 1 can make a failure bestial." or "No Hunger dice: this roll can't be messy or bestial."; positions per Global Constraints.
- `Receipt({ entry, latest })`: numbered; outcome classes `messy` (striped glowing panel) and `bestial` (solid clan panel), as in the mock-up.

- [ ] **Step 1: Write failing tests**: shell renders the five page buttons and switches pages with `aria-current`; typing `dex + stealth` shows the preview with 3 normal and 2 Hunger tiles (fixture loaded via storage); typing `rouse` or `dex + hack` shows none; Enter adds a receipt numbered 1 and hides the preview; ArrowUp restores the last command; `/` focuses the input; a Rouse chip runs immediately and the preview shows for 900ms (fake timers).
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon`. Expected: FAIL.
- [ ] **Step 3: Implement**, porting layout and styles from `docs/mockups/src/e4-neon.html` into `neon.css` (class names may stay; tokens become `--clan`, `--clan-text`, `--clan-fg`, `--clan-pip`, `--clan-pip-border`, `--clan-soft`, `--glow*`).
- [ ] **Step 4: Run** `npx vitest run tests/unit/neon`, then `npm test` (old screen tests still pass; they test components no longer mounted). Expected: PASS. Then `npm run build` succeeds.
- [ ] **Step 5: Commit** `feat(neon): shell, command bar, receipts and dice preview`

### Task 8: Core page

**Files:** Create/fill `src/components/neon/pages/core-page.tsx`; restyle-in-place or copy `Pips`, `TrackerBoxes`, `HungerDrops` from `src/components/sheet/` into `src/components/neon/` (the old ones are deleted in Task 11); Test `tests/unit/neon/core-page.test.tsx`

Content (spec "Core (change in site)"): Hunger (tap a bar to set, Rouse button runs `rouse`, Feed −1 button runs `feed`); Health and Willpower boxes (tap cycles empty → superficial → aggravated, converted to counts with `countsFromTrack` from `src/lib/rules/vitals.ts`), − / + on max, and "formula says N" when `max !== formula`; Humanity rating − / + and 10 boxes with stains filling from the right, − / + stains; attributes (9) and skills (27, grouped physical/social/mental) with tappable dots calling `setTrait`; tapping a trait name appends it to the command input; the latest receipt on top. Everything disabled when `locked`.

- [ ] **Step 1: Write failing tests**: tapping Hunger bar 4 sets Hunger 4; tapping an empty Health box adds a superficial; − on Health max shows "formula says 5" (fixture Stamina 2); + stains on the fixture shows 2 stains and the stored text says `stains: 2`; dots for Wits set 3; locked disables all controls; tapping "Stealth" puts `stealth` in the command input.
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/core-page.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(neon): Core page editing the tracked values`

### Task 9: Powers and Story pages (read-only)

**Files:** Fill `src/components/neon/pages/powers-page.tsx`, `story-page.tsx`; Test `tests/unit/neon/read-only-pages.test.tsx`

Powers: each discipline with dots, powers (name, level, pool, rouse, note when present), rituals/ceremonies/formulae and method; "Out of clan" badge when `outOfClan`; Blood Potency with its effects from `RULES.bloodPotency[bp]` (surge "+N dice", mend "N superficial per Rouse", power bonus, Rouse re-roll "level N and below" or "none", bane severity). Story: concept, ambition, desire, sire, predator type, generation; convictions with touchstone or "No touchstone yet"; merits, backgrounds, loresheets, flaws with dots, `from` shown as "from predator type" / "from clan curse" / "thin-blood", notes; budget counts "Advantages 6 / 7", "Flaws 2 / 2"; extras shown as written (text as paragraphs, lists as lists, maps as two-column rows). Both pages show "From your file" and the export-edit-import hint, and the current warnings list (from `ActiveSheet.warnings`) under a "Notes on your file" heading when non-empty.

- [ ] **Step 1: Write failing tests** with the full-toreador fixture: Obfuscate shows "Out of clan", Presence lists "Lingering Kiss" with level 2; BP 1 shows "+2 dice"; Herd shows "from predator type"; "Advantages 6 / 7"; extras fixture shows `haven` list items and the `notes` text; the hint text is present on both pages; no input or button that edits on either page.
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/read-only-pages.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(neon): Powers and Story pages from the file`

### Task 10: Advance and More pages

**Files:** Fill `src/components/neon/pages/advance-page.tsx`, `more-page.tsx`; Create `src/components/neon/rename-dialog.tsx`, `legacy-notice.tsx`; Test `tests/unit/neon/advance-more.test.tsx`

Advance: XP earned with − / + (`setXpEarned`), spent, left (`earned − spent`, shown negative in clan colour with "overspent" when below 0); a "Raise a stat" section saying "Spending experience in the app comes later." (no list, no buttons). More: character list (switch on tap, active marked, unreadable marked), "New character" (stores `STARTER_TEXT`), "Import .yaml" (file input `accept=".yaml,.yml,text/yaml"`, result shown: error with line, or "Imported" + warnings, or the rename dialog "Same character renamed, or a new one?" with buttons "Renamed" and "New character"), "Export .yaml" (downloads via `downloadText(filename, text, "text/yaml")` with `exportFile`), "Download the template" (serves `templates/character.yaml`: copy it to `public/character-template.yaml` in a `prebuild`/test-checked step; a unit test asserts the two files are identical), delete with confirmation (existing `AlertDialog`), the lock toggle (existing `ModeToggle` restyled), a note "Re-importing a file with the same id replaces that character.", the Dark Pack notice verbatim with a "Dark Pack logo" placeholder box. `LegacyNotice` shows on first load when `legacyEntries()` is non-empty: "Characters from the old format were found. Download them before they're removed." with "Download old data" (one JSON file `kindredkeeper-old-characters.json` = array of the stored JSON values) and "Dismiss" (calls `clearLegacy`).

- [ ] **Step 1: Write failing tests**: + on XP earned stores `earned: 16`; "left" shows −2 for earned 3 / spent 5; import of invalid YAML shows "line 4"; import of a renamed file opens the dialog and "New character" yields two list entries; export calls `downloadText` with `marguerite-vale.yaml` and the exact stored text; the Dark Pack text matches `CREDITS.darkPack.text`; **Review Focus 5**: with `kk.doc.x` present the notice shows, "Download old data" downloads the JSON and leaves the keys, "Dismiss" removes them; template copy is identical.
- [ ] **Step 2: Run** `npx vitest run tests/unit/neon/advance-more.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(neon): Advance and More pages, import, export and old-data notice`

### Task 11: Retire Progeny and the old screens

**Files:** Delete `src/lib/progeny/`, `src/lib/storage/characters.ts`, `src/lib/character/use-active-character.ts`, `src/components/shell/{app-shell,characters-sheet,top-tabs,bottom-nav,screens}.ts(x)`, `src/components/screens/`, `src/components/dice/` (keep `src/lib/rules/dice.ts`), `src/components/sheet/` (replaced in Task 8), `schema/progeny.schema.json`, `schema/fixtures/`, `scripts/gen-types.ts` and the `gen:types` script, their unit tests; `schema/copy.json` and `schema/version.json` only if nothing else imports them (grep first); `src/app/lab/` if it imports anything deleted. Modify `src/config/site.ts` (remove the `progeny` credit: the app no longer uses Progeny's format), `docs/CHARACTER-FORMAT.md` (replace the closing notice with `CREDITS.darkPack.text` verbatim), `docs/AGENT-CONTEXT.md` (Progeny sections replaced by a short "Character format" section pointing at the spec, guide, `src/lib/sheet/`, storage keys; remove the noir theme model), `tests/unit/provenance.test.ts` if it checks the Progeny credit.

- [ ] **Step 1: Write the failing test**: `tests/unit/retired.test.ts` asserts `src/lib/progeny`, `schema/fixtures`, `schema/progeny.schema.json` do not exist and that no file under `src/` contains the text `progeny` (case-insensitive).
- [ ] **Step 2: Run** `npx vitest run tests/unit/retired.test.ts`. Expected: FAIL.
- [ ] **Step 3: Delete and edit** as listed.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test && npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** `refactor: retire the Progeny format and the old screens`

### Task 12: End-to-end tests

**Files:** Modify `tests/e2e/{core,dice,import-export,navigation,persistence,shell,visual,offline,pwa}.spec.ts`, `tests/e2e/helpers/layout.ts`; add `tests/e2e/fixtures/marguerite.yaml` (copy of the full-toreador input).

Cover: import `marguerite.yaml` from More → Core shows Hunger 2 and the toreador glow; type `dex + stealth diff 3` → preview shows 5 dice with 2 Hunger, Enter → receipt 1; tap a Health box → reload → still there; export downloads a file byte-identical to the stored text (comments intact); re-import the export unchanged → replaced silently (one character); re-import with a new name → dialog; phone 360×800 no horizontal scroll on all five pages and touch targets ≥ 40px (reuse `helpers/layout.ts`); desktop 1280×800 shows rail, top bar and receipts; offline reload works; visual snapshots regenerated for Core desktop/phone (`npx playwright test visual --update-snapshots`, then inspect the PNGs by eye before committing).

- [ ] **Step 1: Update specs**, then **run** `npx playwright test`. Expected: the new specs fail only where screens are wrong; fix the app, not the spec, unless the spec contradicts the Global Constraints.
- [ ] **Step 2: Run** `npm run check && npx playwright test`. Expected: all pass.
- [ ] **Step 3: Commit** `test(e2e): YAML characters on the Neon screens`

---

Final check: `npm run check`, `npx playwright test`, and `cd python; .venv/Scripts/python -m pytest -q` all pass.
