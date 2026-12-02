# Powers Locked View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Powers shows every Discipline: lit cards with neon symbols for those with dots, folded dimmed rows for the
rest, a "Locked" chip, and (unlocked) a first dot from a dimmed row.

**Architecture:**
- **The 12 Discipline symbols** are traced once into `public/discipline-art/<key>.svg` (white parts only).
- **They are drawn as CSS masks** filled with the clan colour, inside a drop-shadow wrapper, the way the clan symbol
  works (`.mark-glow` / `.mark`).
- **`powers-page.tsx`** splits the Disciplines into lit cards and dimmed rows; each row keeps its fold state in React
  state.

**Tech Stack:** Next 16 static export, React 19 + React Compiler, sharp + potrace (scripts), Vitest + Testing
Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-powers-locked-view-design.md`

## Global Constraints

- **Branch:** `feat/powers-locked-view`, cut from `main` (which is 1.04).
- **Lit means `dots > 0`; dimmed means `dots === 0`.** Every 1.04 file lists all 12 Disciplines.
- **Copy, exact:**
  - `"Locked"` (page-head chip);
  - `"1 dot unnamed"` / `"N dots unnamed"` (card top right, hidden at 0);
  - `"Not learned yet · N"` (section heading);
  - `"0 dots, not learned yet."` (unfolded row).
- **Dimmed order:** the clan's own Disciplines first, then A to Z by label. The clan's own are
  `inClanDisciplines(clan)` for a clan, `["thin_blood_alchemy"]` for thin-bloods, and none for Caitiff or a clan
  the app doesn't know.
- **Rows fold on their own and start folded on every visit.** Nothing is remembered.
- **Dark Pack:** `public/discipline-art/` gets a README like `public/dice-art/README.md` and a row in
  `docs/DARK-PACK-LEGAL-NOTES.md`. Source PNGs go in the git-ignored `assets/dark-pack/disciplines/`.
- **Project rules:**
  - React Compiler rules: no storage reads or `ref.current` writes during render.
  - Phone tap targets at least 40 px.
  - Test first; `npm run check` and `npm run test:e2e` green; Windows visual baselines updated only deliberately.
- **Commit on the branch as the steps say; never push.**

## Review Focus

1. **Phones:** a dimmed row and the dots inside an unfolded row are tap targets of at least 40 px. Pinned by the
   existing layout e2e (`expectTapTargets(page, "main button, …", 40)` on every page); Task 5 runs it with rows
   unfolded.
2. **A clan the app doesn't know** (`clan: Moonborn`): no clan-first group, a plain A-to-Z order, no crash. Pinned in
   Task 3.
3. **Offline:** the symbols load with no network, like the clan art. Pinned in Task 1 (the service worker's
   cacheable paths).
4. **GitHub Pages sub-path:** symbol URLs carry `/Kindred-Keeper`. Pinned in Task 1.
5. **A new character with every Discipline at 0:** no lit cards; a "No Discipline has dots yet." card, then the 12
   rows. Pinned in Task 3.

---

### Task 1: The traced symbols and their URLs

**Files:**
- Create:
  - `scripts/trace-discipline-art.mjs`;
  - `public/discipline-art/<key>.svg` (12, generated) and `public/discipline-art/README.md`;
  - `src/lib/discipline-art.ts`;
  - `tests/unit/discipline-art.test.ts`.
- Modify:
  - `scripts/sw.template.js:17` (`CACHEABLE` gains `discipline-art\/`), `tests/unit/pwa/build-sw.test.ts`;
  - `docs/DARK-PACK-LEGAL-NOTES.md` (one table row like the dice row);
  - `assets/dark-pack/README.md` (layout line; git-ignored, local only).

**Interfaces:**
- Produces: `disciplineArtUrl(key: string): string | null` returns `withBase("/discipline-art/<key>.svg")` for the 12
  keys in `DISCIPLINES`, and `null` for any other key.

- [ ] **Step 1: Write the failing tests**

`tests/unit/discipline-art.test.ts`:
```ts
it("each of the 12 has a scalable one-colour SVG", () => {
  for (const k of DISCIPLINES) {
    const svg = readFileSync(join(process.cwd(), `public/discipline-art/${k}.svg`), "utf8");
    expect(svg, k).toMatch(/<svg[^>]*viewBox=/);
    expect(svg, k).not.toMatch(/<svg[^>]*\swidth=/);
    expect(svg, k).toContain("<path");
  }
  expect(readFileSync(join(process.cwd(), "public/discipline-art/README.md"), "utf8")).toContain("Dark Pack Agreement");
});
it("URLs for the 12, null otherwise", () => {
  expect(disciplineArtUrl("presence")).toBe("/discipline-art/presence.svg");
  expect(disciplineArtUrl("bloodlust")).toBeNull();
});
it("carries the GitHub Pages sub-path", () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
  expect(disciplineArtUrl("auspex")).toBe("/Kindred-Keeper/discipline-art/auspex.svg");
});
```
In `build-sw.test.ts` `renderWorker`: `expect(sw).toContain("discipline-art\\/");`

- [ ] **Step 2: Run them and watch them fail**

Run: `npx vitest run tests/unit/discipline-art.test.ts tests/unit/pwa/build-sw.test.ts`
Expected: FAIL (module and files missing; `CACHEABLE` lacks the path).

- [ ] **Step 3: Copy the source PNGs** from `assets/dark-pack/wod-pack/WoD-Logos-and-Symbols.zip`
  (`Vampire Symbols/Vampire Discipline Symbols/*.png`) into `assets/dark-pack/disciplines/`, renamed to the keys:
  - `<Name>-rombo.png` → `<name>.png`;
  - `Thaumaturgy-rombo.png` → `blood_sorcery.png`;
  - `Thinblood_alchemy.png` → `thin_blood_alchemy.png`.

- [ ] **Step 4: Write `scripts/trace-discipline-art.mjs`** on the model of `scripts/trace-dice-art.mjs`.
  - Read each PNG.
  - Keep only white pixels: alpha above 128 and red, green and blue each above 200 become ink. The red fill and
    transparency become background. Do this on the raw RGBA buffer, as in the throwaway mockup's tracer.
  - Size the result 600 px square.
  - Trace with potrace (`threshold: 128, turdSize: 8, optTolerance: 0.3, color: "#000", background: "transparent"`).
  - Write `public/discipline-art/<key>.svg` through the same `scalable()` (viewBox only).
  - Run it: `node scripts/trace-discipline-art.mjs`.

  Write the README (dice README wording, naming the pack's "Vampire Discipline Symbols" and Thaumaturgy standing for
  Blood Sorcery), `discipline-art.ts`, the `CACHEABLE` path and the legal-notes row.

- [ ] **Step 5: Run and watch them pass**

Run: `npx vitest run tests/unit/discipline-art.test.ts tests/unit/pwa/build-sw.test.ts`
Expected: PASS. Open one SVG to confirm: Obfuscate is a diamond outline only.

- [ ] **Step 6: Commit**

```bash
git add scripts/trace-discipline-art.mjs public/discipline-art src/lib/discipline-art.ts scripts/sw.template.js tests/unit docs/DARK-PACK-LEGAL-NOTES.md
git commit -m "feat: the 12 Discipline symbols, traced from the Dark Pack zip"
```

### Task 2: `DisciplineSymbol`, lit and unlit

**Files:**
- Create: `src/components/neon/discipline-symbol.tsx`, `tests/unit/neon/discipline-symbol.test.tsx`
- Modify: `src/app/neon.css` (next to `.mark-glow` / `.mark`)

**Interfaces:**
- Consumes: `disciplineArtUrl` (Task 1).
- Produces: `DisciplineSymbol({ disc, lit, small }: { disc: string; lit: boolean; small?: boolean })`. It renders
  `<span className="dsg[ plain][ small]" data-disc={disc} data-lit={lit ? "true" : "false"} aria-hidden="true">`
  around `<i className="dsm" style={{ "--disc": 'url("…")' }} />`. With no URL (a Storyteller-made Discipline) it
  adds the `plain` class and no `--disc`.

- [ ] **Step 1: Write the failing test**

```tsx
it("lit and unlit carry their state and the symbol URL", () => {
  const { container } = render(<><DisciplineSymbol disc="presence" lit /><DisciplineSymbol disc="animalism" lit={false} /></>);
  const [a, b] = container.querySelectorAll(".dsg");
  expect(a).toHaveAttribute("data-lit", "true");
  expect((a.firstChild as HTMLElement).style.getPropertyValue("--disc")).toBe('url("/discipline-art/presence.svg")');
  expect(b).toHaveAttribute("data-lit", "false");
  expect(a).toHaveAttribute("aria-hidden", "true");
});
it("a Storyteller-made Discipline gets the plain diamond", () => {
  const { container } = render(<DisciplineSymbol disc="bloodlust" lit />);
  expect(container.querySelector(".dsg")).toHaveClass("plain");
});
```

- [ ] **Step 2: Run and watch it fail.** Run `npx vitest run tests/unit/neon/discipline-symbol.test.tsx`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement the component and CSS.**
  - `.dsg` is the glow wrapper. Lit: `filter: drop-shadow(0 0 1.5px var(--accent)) drop-shadow(0 0 5px var(--accent))`.
  - `.dsm` is 44 px square (`.small`: 28 px), masked by `var(--disc)` (both `-webkit-mask` and `mask`, `center/contain no-repeat`).
  - Lit fill: `var(--tube)`. Unlit fill: `var(--grey)`.
  - `.plain .dsm`: no mask; a rotated square outline (2 px border, same colours).

- [ ] **Step 4: Run and watch it pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/neon/discipline-symbol.tsx src/app/neon.css tests/unit/neon/discipline-symbol.test.tsx
git commit -m "feat: Discipline symbols drawn lit or unlit in the clan colour"
```

### Task 3: The locked layout: lit cards, dimmed rows, the Locked chip

**Files:**
- Modify: `src/components/neon/pages/powers-page.tsx`, `src/components/neon/page-parts.tsx` (`PageHead`),
  `src/app/neon.css`
- Test: `tests/unit/neon/powers-page.test.tsx`

**Interfaces:**
- Consumes: `DisciplineSymbol` (Task 2).
- Produces:
  - `PageHead({ title, sub, file, locked }: { …; locked?: boolean })`, which adds
    `<span className="rob lock">Locked</span>` when `locked` is set. Only Powers passes it.
  - Each dimmed row is a `<section className="card drow">` holding a `<button aria-expanded aria-controls>` whose
    accessible name starts with the Discipline's label. Its unfolded content sits in an element with that id.
  - Task 4 adds the dots inside that content.

- [ ] **Step 1: Write the failing tests** (in `powers-page.test.tsx`; `MARGUERITE` is the 1.04 Toreador fixture:
  Presence 2, Auspex 1, Celerity 1, Obfuscate 1, the rest 0).

```tsx
const rows = (main: HTMLElement) => within(main).getAllByRole("button", { expanded: false }).map((b) => b.textContent!.replace(/[^A-Za-z -].*$/, "").trim());
it("lit cards: every Discipline above 0 dots, in file order, with a lit symbol", async () => {
  const main = await powers();
  expect([...main.querySelectorAll(".card.lit .h")].map((h) => h.textContent)).toEqual(["Presence", "Auspex", "Celerity", "Obfuscate"]);
  expect(card(main, "Presence").querySelector('.dsg[data-disc="presence"]')).toHaveAttribute("data-lit", "true");
  expect(within(main).queryByRole("region", { name: "Animalism" })).toBeNull();
});
it("dimmed rows: Not learned yet · 8, A to Z for a Toreador with all three in clan lit", async () => {
  const main = await powers();
  expect(main).toHaveTextContent("Not learned yet · 8");
  expect(rows(main)).toEqual(["Animalism", "Blood Sorcery", "Dominate", "Fortitude", "Oblivion", "Potence", "Protean", "Thin-blood Alchemy"]);
});
it("the clan's own dimmed Disciplines come first (Tremere)", async () => {
  const main = await powers(withClan("Tremere"));
  expect(rows(main).slice(0, 3)).toEqual(["Blood Sorcery", "Dominate", "Animalism"]);
});
it("thin-blood: Thin-blood Alchemy first; unknown clan: plain A to Z", async () => {
  expect(rows(await powers(withClan("Thin-blood")))[0]).toBe("Thin-blood Alchemy");
  cleanup();
  expect(rows(await powers(withClan("Moonborn")))[0]).toBe("Animalism");
});
it("a row unfolds and folds", async () => {
  const main = await powers();
  const row = within(main).getByRole("button", { name: /^Animalism/ });
  await userEvent.click(row);
  expect(row).toHaveAttribute("aria-expanded", "true");
  expect(main).toHaveTextContent("0 dots, not learned yet.");
  await userEvent.click(row);
  expect(row).toHaveAttribute("aria-expanded", "false");
  expect(main).not.toHaveTextContent("0 dots, not learned yet.");
});
it("an unfolded row shows what is still written under it", async () => {
  const main = await powers(MARGUERITE.replace("    rituals: []\n", "    rituals: [Ward against Ghouls]\n"));
  await userEvent.click(within(main).getByRole("button", { name: /^Blood Sorcery/ }));
  expect(main).toHaveTextContent("Ward against Ghouls");
});
it("dots without a named power show top right", async () => {
  const main = await powers(MARGUERITE.replace("  auspex:\n    dots: 1\n", "  auspex:\n    dots: 2\n"));
  expect(card(main, "Auspex")).toHaveTextContent("2 dots unnamed");
  expect(card(main, "Celerity")).toHaveTextContent("1 dot unnamed");
  expect(card(main, "Presence")).not.toHaveTextContent("unnamed");
  expect(main).not.toHaveTextContent("without a power named");
});
it("a Storyteller-made Discipline: lit above 0 with the plain diamond, dimmed at 0", async () => {
  const main = await powers(MARGUERITE.replace("  thin_blood_alchemy:", "  bloodlust:\n    dots: 1\n  thin_blood_alchemy:"));
  expect(card(main, "Bloodlust").querySelector(".dsg")).toHaveClass("plain");
});
it("every Discipline at 0: a 'No Discipline has dots yet.' card and 12 rows", async () => {
  const zero = MARGUERITE.replace(/(\n  (presence|auspex|celerity|obfuscate):\n    dots: )\d/g, "$10");
  const main = await powers(zero);
  expect(main).toHaveTextContent("No Discipline has dots yet.");
  expect(main).toHaveTextContent("Not learned yet · 12");
});
it("locked: the Locked chip; unlocked: none", async () => {
  setLocked(true);
  expect(await powers()).toHaveTextContent(/Locked/);
  cleanup();
  setLocked(false);
  expect(await powers()).not.toHaveTextContent(/Locked/);
});
```

Change these existing tests:
- "a Discipline at 0 dots has no card yet" becomes the rows test above (delete it).
- "dots without a named power are counted" is replaced by the top-right test.
- "locked: no reminder, no buttons, the export hint": the only buttons now are the 8 fold buttons, and none named
  `/^Set /`.

- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/neon/powers-page.test.tsx`. Expected: the new tests FAIL.

- [ ] **Step 3: Implement.**
  - Lit cards: `Card` with `className="lit s4"`, `aside={<span className="hint">…unnamed</span>}`, and the symbol
    before the big number in `.dn`.
  - The "No Discipline has dots yet." card when nothing is lit.
  - The section heading (`<h3 className="sect">`, full width) and the rows (`.drow`, full width, a minimum of 44 px
    tall).
  - The order helper, with the Global Constraints rule.
  - `const [open, setOpen] = useState<ReadonlySet<string>>(new Set())`.
  - An unfolded row shows "0 dots, not learned yet." plus the same power groups and rite lists the cards use, so
    reuse the card's list rendering as a small component.
  - `PageHead` gets `locked`.
  - Remove the Task-1-era `shown` filter and the "without a power named" line.

- [ ] **Step 4: Run and watch them pass.** Run `npx vitest run tests/unit/neon`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/neon src/app/neon.css tests/unit/neon/powers-page.test.tsx
git commit -m "feat: Powers shows every Discipline: lit cards, folded dimmed rows, a Locked chip"
```

### Task 4: Unlocked, a first dot from a dimmed row

**Files:**
- Modify: `src/components/neon/pages/powers-page.tsx`
- Test: `tests/unit/neon/powers-page.test.tsx`

**Interfaces:**
- Consumes: the dimmed row's unfolded content (Task 3); `active.actions.setDisciplineDots(key, v)` and `Dots`
  (stage 1).

- [ ] **Step 1: Write the failing tests**

```tsx
it("unlocked: an unfolded row has dots; a first dot lights the Discipline; undo puts it back", async () => {
  const main = await powers();
  await userEvent.click(within(main).getByRole("button", { name: /^Animalism/ }));
  await userEvent.click(within(main).getByRole("button", { name: "Set Animalism to 1" }));
  expect(dots("Animalism")).toBe(1);
  expect(card(main, "Animalism")).toBeInTheDocument();
  await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "undo{Enter}");
  expect(dots("Animalism")).toBe(0);
  expect(within(main).getByRole("button", { name: /^Animalism/ })).toBeInTheDocument();
});
it("locked: an unfolded row has no dots to tap", async () => {
  setLocked(true);
  const main = await powers();
  await userEvent.click(within(main).getByRole("button", { name: /^Animalism/ }));
  expect(within(main).queryByRole("button", { name: /^Set Animalism/ })).toBeNull();
});
```

- [ ] **Step 2: Run and watch them fail.** Run `npx vitest run tests/unit/neon/powers-page.test.tsx`. Expected: the first FAILS (no "Set Animalism to 1").

- [ ] **Step 3: Implement.** While unlocked, the unfolded content starts with
  `<Dots name={d.label} value={0} disabled={false} onChange={(v) => active.actions.setDisciplineDots(d.key, v)} />`.

- [ ] **Step 4: Run and watch them pass.** Run `npx vitest run tests/unit/neon`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/neon/pages/powers-page.tsx tests/unit/neon/powers-page.test.tsx
git commit -m "feat: unlocked, a dimmed Discipline takes its first dot from its row"
```

### Task 5: Browser tests and docs

**Files:**
- Modify: `tests/e2e/neon.spec.ts` (the Powers test), `tests/e2e/layout.spec.ts` (only if the tap-target sweep needs
  rows unfolded)
- Modify:
  - `AGENTS.md` ("What is done": the Powers locked view under 1.04 unreleased);
  - `docs/ROADMAP.md` (Next becomes the unlocked view; Done gains this);
  - `docs/HANDOFF.md`, `src/components/neon/AGENTS.md` (`discipline-symbol.tsx`);
  - `src/lib/sheet/AGENTS.md` (no change expected; check);
  - `docs/superpowers/README.md` (this plan, Done).

- [ ] **Step 1: Extend the Powers e2e test**
  - After the dots tap, expect `main` to contain "Not learned yet · 8".
  - Click the button named `/^Animalism/`, then expect "0 dots, not learned yet." to be visible.
  - Lock editing (More → Lock editing), go back to Powers, and expect the chip text "Locked".

- [ ] **Step 2: Run** `npx playwright test tests/e2e/neon.spec.ts -g Powers`. Expected: PASS on desktop, phone and phone-webkit.

- [ ] **Step 3: Docs** as listed. The format guide needs no change.

- [ ] **Step 4: Full gates.** Run `npm run check` and `npm run test:e2e`. Expected: green. If a visual snapshot of Core changed, look at the diff image before deciding; Powers has no baseline.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e docs AGENTS.md src/components/neon/AGENTS.md
git commit -m "docs: the Powers locked view"
```
