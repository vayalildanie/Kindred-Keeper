# YAML character format, part 1 (format core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A TypeScript library that opens a KindredKeeper YAML character, returns a normalised sheet plus warnings, edits tracked values without damaging the text, and decides how a re-imported file matches stored characters; plus the template, the newcomer guide, shared fixtures and a Python checker.

**Architecture:** New folder `src/lib/sheet/`. `readSheet(text)` parses with the `yaml` package (YAML 1.2 Document API) and validates into a plain `Sheet` object. Editing works on the same `Document` and returns new text via `doc.toString()`, touching only the edited node. Nothing in the app is rewired in this plan; the Progeny code stays until part 2, so the app keeps working.

**Tech Stack:** TypeScript, `yaml` (eemeli/yaml 2.x), Vitest. Python 3.12 + `ruamel.yaml` + pytest for the checker.

**Spec:** `docs/superpowers/specs/2026-11-25-yaml-character-format-design.md` (approved 2026-11-29).

**Part 2 (separate plan, written after this one lands):** storage on `kk.sheet.*`, the old-data notice, retiring `src/lib/progeny/` and `schema/`, and the Neon Nocturne screens with the dice preview.

## Global Constraints

- Only `name` and `clan` are required. Nothing else ever blocks opening.
- "Cannot open" only for: invalid YAML, duplicate keys, missing or empty `name` or `clan`. Report the line number.
- Parse as YAML 1.2: `no`, `yes`, `on`, `off` stay text.
- Key order never changes meaning; list order is kept for display.
- Keys match ignoring case, and spaces equal underscores (`Animal Ken` = `animal_ken`). The app writes canonical lowercase_underscore only for keys it adds.
- Defaults: attributes 1, skills 0, Blood Potency 1 (0 for Thin-blood), Hunger 1, Health max = Stamina + 3, Willpower max = Composure + Resolve, damage 0, Humanity 7, stains 0, experience 0/0.
- Ranges: attributes 1-5, skills 0-5, disciplines 0-5, advantages/flaws 1-5, Blood Potency 0-10, generation 4-16, Hunger 0-5, Humanity 0-10.
- Non-whole-number dots become the default and warn; blank means the default silently; `"3"` is 3. The file text is never changed by reading.
- Budgets (guidance only): bought merits + backgrounds + loresheets ≤ 7 dots, bought flaws ≤ 2. Items with `from:` are outside the budget.
- Disciplines are never refused; out-of-clan ones are flagged. Caitiff: no flags. Thin-blood: every discipline except `thin_blood_alchemy` is flagged.
- Unknown sections are kept in `extras`, in file order, never warned.
- Dark Pack: names and numbers only; guide and template text in our own words, no rules text from books.
- Rules data (clan disciplines, BP table, XP multipliers, budgets) carries `"verified": false`.
- `tracking.id` format: `kk-` + 6 lowercase hex characters.

## Review Focus

1. **Hand-typed YAML mistakes** (tab indentation, a missing space after a colon, a colon inside a merit name): must give "cannot open" with a line number, never a crash. Test in Task 2.
2. **A Windows file with a BOM and CRLF line endings**: must open, and an edit must keep CRLF. Test in Task 7.
3. **Editing a value the writer left out** (no `tracking:` block at all, then tap a Health box): the editor must add `tracking` at the end of the file in canonical form without touching anything else. Test in Task 7.
4. **A stat written with odd spelling** (`Animal Ken: 2`, `STRENGTH: 3`): editing it must change that exact line, not add a second `animal_ken` key. Test in Task 7.
5. **The template itself**: an untouched copy of `templates/character.yaml` with only name and clan filled must open with zero warnings. Test in Task 10.

---

## File structure

| File | Responsibility |
|---|---|
| `src/lib/sheet/types.ts` | `Sheet`, `Warning`, `ReadResult` and related types. |
| `src/lib/sheet/names.ts` | Attribute/skill/discipline key lists, `canonicalKey`, `resolveClan`. |
| `src/lib/sheet/data/rules.json` | Clan in-clan disciplines, BP effects table, XP multipliers, budgets (`verified: false`). |
| `src/lib/sheet/read.ts` | `readSheet(text)`: parse + validate. Section readers live in small helpers in the same folder: `read-traits.ts`, `read-disciplines.ts`, `read-advantages.ts`, `read-tracking.ts`. |
| `src/lib/sheet/edit.ts` | Comment-preserving edits, `ensureId`. |
| `src/lib/sheet/match.ts` | Re-import matching (option B). |
| `tests/unit/sheet/*.test.ts` | One test file per source file. |
| `schema/sheet-fixtures/<case>/input.yaml`, `expected.json`, `warnings.json` (or `error.txt`) | Shared fixtures. |
| `tests/unit/sheet/fixtures.test.ts` | Runs every fixture through `readSheet`. |
| `python/kk_sheet/read.py`, `python/tests/test_fixtures.py`, `python/pyproject.toml` | Python checker over the same fixtures. |
| `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Template and guide. |

## Shared types (Task 1 defines; every later task uses these names)

```ts
export type WarningCode =
  | "bad-number" | "out-of-range" | "unknown-clan" | "unknown-attribute" | "unknown-skill"
  | "out-of-clan" | "power-level-high" | "too-many-powers" | "misplaced-list"
  | "over-budget-advantages" | "over-budget-flaws" | "thin-blood-mismatch"
  | "specialty-no-dots" | "too-many-convictions" | "max-differs" | "xp-overspent"
  | "predator-thin-blood" | "bad-id";
export interface Warning { code: WarningCode; path: (string | number)[]; line: number | null; message: string }
export type ClanKind = "clan" | "caitiff" | "thin-blood" | "custom";
export interface Clan { label: string; key: string | null; kind: ClanKind }
export interface Power { name: string; level: number | null; pool: string | null; rouse: number | null; requires: string | null; note: string | null }
export interface Discipline { key: string; label: string; dots: number; outOfClan: boolean; powers: Power[]; rituals: string[]; ceremonies: string[]; formulae: string[]; method: string | null }
export interface Advantage { name: string; dots: number; from: "predator" | "clan_curse" | "thin_blood" | null; note: string | null }
export interface Conviction { conviction: string; touchstone: string | null }
export interface Track { max: number; superficial: number; aggravated: number; formula: number }
export interface Tracking { hunger: number; health: Track; willpower: Track; humanity: { rating: number; stains: number }; experience: { earned: number; spent: number }; id: string | null }
export interface Sheet {
  name: string; clan: Clan; predatorType: string | null; generation: number | null; bloodPotency: number;
  sire: string | null; concept: string | null; ambition: string | null; desire: string | null;
  attributes: Record<string, number>; skills: Record<string, number>; specialties: Record<string, string[]>;
  disciplines: Discipline[]; merits: Advantage[]; backgrounds: Advantage[]; loresheets: Advantage[]; flaws: Advantage[];
  convictions: Conviction[]; tracking: Tracking; extras: { key: string; value: unknown }[];
  budgets: { advantages: { used: number; limit: number }; flaws: { used: number; limit: number } };
}
export type ReadResult =
  | { ok: true; sheet: Sheet; warnings: Warning[]; doc: import("yaml").Document }
  | { ok: false; error: { message: string; line: number | null } };
```

`attributes` and `skills` always hold all 9 / 27 canonical keys. Unknown trait names go to `extras` under the key `attributes.<name>` / `skills.<name>` as well as warning.

---

### Task 1: Names, rules data and types

**Files:**
- Create: `src/lib/sheet/types.ts`, `src/lib/sheet/names.ts`, `src/lib/sheet/data/rules.json`
- Modify: `package.json` (add `"yaml": "^2.8.0"` to dependencies via `npm install yaml@^2.8.0`)
- Test: `tests/unit/sheet/names.test.ts`

**Interfaces:**
- Produces: the types above; `ATTRIBUTES: readonly string[]` (9, order strength, dexterity, stamina, charisma, manipulation, composure, intelligence, wits, resolve); `SKILLS: readonly string[]` (27 canonical keys, physical then social then mental, `animal_ken`); `DISCIPLINES: readonly string[]` (animalism, auspex, blood_sorcery, celerity, dominate, fortitude, obfuscate, oblivion, potence, presence, protean, thin_blood_alchemy); `canonicalKey(s: string): string`; `resolveClan(s: string): Clan`; `inClanDisciplines(clan: Clan): readonly string[]`; `RULES` (typed import of rules.json).

- [ ] **Step 1: Write the failing test**

```ts
test("canonicalKey folds case and spaces", () => {
  expect(canonicalKey("Animal Ken")).toBe("animal_ken");
  expect(canonicalKey("  STRENGTH ")).toBe("strength");
  expect(canonicalKey("thin-blood alchemy")).toBe("thin_blood_alchemy");
});
test("resolveClan knows clans, aliases and exceptions", () => {
  expect(resolveClan("ministry")).toEqual({ label: "The Ministry", key: "ministry", kind: "clan" });
  expect(resolveClan("Banu Haqim").key).toBe("banu_haqim");
  expect(resolveClan("Thinblood")).toEqual({ label: "Thin-blood", key: "thin_blood", kind: "thin-blood" });
  expect(resolveClan("caitiff").kind).toBe("caitiff");
  expect(resolveClan("Salubri Antitribu")).toEqual({ label: "Salubri Antitribu", key: null, kind: "custom" });
});
test("in-clan disciplines come from rules data", () => {
  expect(inClanDisciplines(resolveClan("Toreador"))).toEqual(["auspex", "celerity", "presence"]);
  expect(inClanDisciplines(resolveClan("Caitiff"))).toEqual([]);
});
test("rules data is flagged unverified", () => expect(RULES.verified).toBe(false));
test("lists have the V5 sizes", () => {
  expect(ATTRIBUTES).toHaveLength(9); expect(SKILLS).toHaveLength(27);
});
```

- [ ] **Step 2: Run it to see it fail** — `npx vitest run tests/unit/sheet/names.test.ts`. Expected: FAIL, cannot find module `@/lib/sheet/names`.

- [ ] **Step 3: Implement.** `canonicalKey`: trim, lowercase, replace runs of spaces/hyphens with `_`. Clan keys: the 14 clans of the existing `src/lib/clans.ts` `CLAN_ACCENTS` keys (reuse them so colours line up) plus `caitiff`, `thin_blood`. Aliases: `ministry`, `the ministry`, `followers of set` → ministry; `banu haqim`, `banu_haqim` → banu_haqim; `thinblood`, `thin blood`, `thin-blood` → thin_blood. `rules.json` holds `{ "verified": false, "inClan": {clanKey: [3 keys]}, "bloodPotency": [{ "level":0..10, "surge":n, "mend":n, "rouseReroll":n, "baneSeverity":n }], "xpMultiplier": {...}, "budgets": {"advantages":7,"flaws":2} }`; take values from `docs/AGENT-CONTEXT.md` "V5 sheet minimum" and the V5 report it cites.

- [ ] **Step 4: Run it to see it pass** — same command. Expected: PASS.

- [ ] **Step 5: Commit** — `git add package.json package-lock.json src/lib/sheet tests/unit/sheet && git commit -m "feat(sheet): names, clan lookup and rules data for the YAML format"`

### Task 2: readSheet, the "cannot open" cases

**Files:** Create `src/lib/sheet/read.ts`; Test `tests/unit/sheet/read-open.test.ts`

**Interfaces:**
- Consumes: Task 1 types and `resolveClan`.
- Produces: `readSheet(text: string): ReadResult`. Parse with `parseDocument(text, { version: "1.2", uniqueKeys: true, prettyErrors: true })`; strip a leading BOM first. Line numbers are 1-based from `error.linePos[0].line`.

- [ ] **Step 1: Write the failing tests**

```ts
const bad = (t: string) => { const r = readSheet(t); if (r.ok) throw new Error("opened"); return r.error; };
test("minimal file opens", () => expect(readSheet("name: Ana\nclan: Brujah\n").ok).toBe(true));
test("missing name", () => expect(bad("clan: Brujah\n").message).toMatch(/name/i));
test("empty clan", () => expect(bad("name: Ana\nclan:\n").message).toMatch(/clan/i));
test("duplicate key gives its line", () => expect(bad("name: Ana\nclan: Brujah\nname: Bo\n").line).toBe(3));
test("tab indentation is a readable error, not a throw", () => {
  const e = bad("name: Ana\nclan: Brujah\nattributes:\n\tstrength: 2\n"); expect(e.line).toBe(4);
});
test("colon inside an unquoted merit name", () => {
  expect(bad("name: Ana\nclan: Brujah\nmerits:\n  Contacts: Criminal: 3\n").line).toBe(4);
});
test("root that is a list", () => expect(bad("- a\n- b\n").message).toMatch(/name/i));
test("YAML 1.2: no stays text", () => {
  const r = readSheet("name: no\nclan: Brujah\n"); expect(r.ok && r.sheet.name).toBe("no");
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/read-open.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement `readSheet`** returning `ok:false` for the cases above with messages "This file isn't valid YAML: …", "The file needs a name: line", "The file needs a clan: line". On success return a sheet built by stub section readers that only fill name, clan and defaults (later tasks fill the rest).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): open YAML characters and report blocking errors by line`

### Task 3: Identity, attributes, skills, specialties

**Files:** Create `src/lib/sheet/read-traits.ts`, `src/lib/sheet/numbers.ts`; Modify `read.ts`; Test `tests/unit/sheet/read-traits.test.ts`

**Interfaces:**
- Produces: `dotValue(node: unknown, fallback: number, min: number, max: number, path, warn): number` in `numbers.ts` (used by Tasks 4-6): blank/null → fallback silently; integer or digit-only string → number, clamped with `out-of-range` warning; anything else → fallback with `bad-number`. Warnings carry the node's line (use `LineCounter` passed into `parseDocument`).

- [ ] **Step 1: Write the failing tests**

```ts
const open = (body: string) => { const r = readSheet("name: Ana\nclan: Brujah\n" + body); if (!r.ok) throw r.error; return r; };
test("unlisted attributes are 1, skills 0", () => {
  const { sheet } = open(""); expect(sheet.attributes.wits).toBe(1); expect(sheet.skills.animal_ken).toBe(0);
});
test("odd spelling maps to canonical keys", () => {
  const { sheet } = open("attributes:\n  STRENGTH: 3\nskills:\n  Animal Ken: 2\n");
  expect(sheet.attributes.strength).toBe(3); expect(sheet.skills.animal_ken).toBe(2);
});
test("quoted number, blank and junk", () => {
  const { sheet, warnings } = open("attributes:\n  strength: \"3\"\n  dexterity:\n  stamina: lots\n");
  expect(sheet.attributes).toMatchObject({ strength: 3, dexterity: 1, stamina: 1 });
  expect(warnings.map((w) => [w.code, w.line])).toEqual([["bad-number", 6]]);
});
test("out of range is clamped and warned", () => {
  const { sheet, warnings } = open("skills:\n  brawl: 7\n");
  expect(sheet.skills.brawl).toBe(5); expect(warnings[0].code).toBe("out-of-range");
});
test("unknown skill is kept as extra and warned", () => {
  const { sheet, warnings } = open("skills:\n  hacking: 2\n");
  expect(warnings[0].code).toBe("unknown-skill"); expect(sheet.extras).toContainEqual({ key: "skills.hacking", value: 2 });
});
test("specialty on a 0-dot skill warns", () => {
  expect(open("specialties:\n  occult: [Ghosts]\n").warnings[0].code).toBe("specialty-no-dots");
});
test("identity fields and blood potency default", () => {
  const { sheet } = open("predator_type: Siren\ngeneration: 12\nsire: Marcel\n");
  expect(sheet).toMatchObject({ predatorType: "Siren", generation: 12, sire: "Marcel", bloodPotency: 1 });
  expect(readSheet("name: A\nclan: Thin-blood\n").ok && (readSheet("name: A\nclan: Thin-blood\n") as any).sheet.bloodPotency).toBe(0);
});
test("predator type on thin-blood is noted", () => {
  const r = readSheet("name: A\nclan: Thin-blood\npredator_type: Alleycat\n");
  expect(r.ok && r.warnings[0].code).toBe("predator-thin-blood");
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/read-traits.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `readTraits(map, warn): Pick<Sheet, "predatorType"|...|"specialties">` plus extras for unknown traits. Top-level keys are matched with `canonicalKey`.
- [ ] **Step 4: Run** it, then `npx vitest run tests/unit/sheet`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat(sheet): read identity, attributes, skills and specialties`

### Task 4: Disciplines

**Files:** Create `src/lib/sheet/read-disciplines.ts`; Modify `read.ts`; Test `tests/unit/sheet/read-disciplines.test.ts`

**Interfaces:** Consumes `dotValue`, `inClanDisciplines`. Produces `readDisciplines(node, clan, warn): Discipline[]` in file order. `label` is a title-cased name (`blood_sorcery` → "Blood Sorcery"); unknown discipline names are kept (label as written), never warned.

- [ ] **Step 1: Write the failing tests**

```ts
test("short and long forms", () => {
  const { sheet } = open("disciplines:\n  auspex: 1\n  obfuscate:\n    dots: 2\n    powers:\n      - Cloak of Shadows\n      - name: Silence of Death\n        level: 1\n        pool: Wits + Obfuscate\n");
  expect(sheet.disciplines.map((d) => [d.key, d.dots])).toEqual([["auspex", 1], ["obfuscate", 2]]);
  expect(sheet.disciplines[1].powers[1]).toEqual({ name: "Silence of Death", level: 1, pool: "Wits + Obfuscate", rouse: null, requires: null, note: null });
});
test("out of clan is flagged, never refused", () => {
  const { sheet, warnings } = open("disciplines:\n  dominate: 1\n"); // clan Brujah
  expect(sheet.disciplines[0].outOfClan).toBe(true); expect(warnings[0].code).toBe("out-of-clan");
});
test("caitiff never flagged; thin-blood flags all but alchemy", () => {
  const c = readSheet("name: A\nclan: Caitiff\ndisciplines:\n  dominate: 1\n");
  expect(c.ok && c.sheet.disciplines[0].outOfClan).toBe(false);
  const t = readSheet("name: A\nclan: Thin-blood\ndisciplines:\n  thin_blood_alchemy:\n    dots: 1\n    formulae: [Far Reach]\n  auspex: 1\n");
  expect(t.ok && t.sheet.disciplines.map((d) => d.outOfClan)).toEqual([false, true]);
});
test("power above dots, too many powers, rituals in the wrong place", () => {
  const { warnings } = open("disciplines:\n  potence:\n    dots: 1\n    powers:\n      - { name: Prowess, level: 2 }\n      - Lethal Body\n    rituals: [Ward]\n");
  expect(warnings.map((w) => w.code).sort()).toEqual(["misplaced-list", "power-level-high", "too-many-powers"]);
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/read-disciplines.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `rituals` only under blood_sorcery, `ceremonies` only under oblivion, `formulae`/`method` only under thin_blood_alchemy; elsewhere warn `misplaced-list` and still keep the list.
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): read disciplines with out-of-clan flags`

### Task 5: Advantages, flaws, budgets, convictions, extras

**Files:** Create `src/lib/sheet/read-advantages.ts`; Modify `read.ts`; Test `tests/unit/sheet/read-advantages.test.ts`

**Interfaces:** Produces `readAdvantages(node, warn): Advantage[]`, `budgets(sheet): Sheet["budgets"]`, `readConvictions(node, warn): Conviction[]`. Any top-level key not in the spec's section table goes to `extras` with its plain JS value (`node.toJSON()`), in file order. `sheet` (format version) is read and not kept in extras.

- [ ] **Step 1: Write the failing tests**

```ts
test("short and long advantage forms", () => {
  const { sheet } = open("backgrounds:\n  Contacts (Criminal): 3\n  Herd:\n    dots: 2\n    from: predator\n    note: night shift\n");
  expect(sheet.backgrounds).toEqual([
    { name: "Contacts (Criminal)", dots: 3, from: null, note: null },
    { name: "Herd", dots: 2, from: "predator", note: "night shift" }]);
});
test("budgets skip from: items and warn when over", () => {
  const { sheet, warnings } = open("merits:\n  Iron Gullet: 3\nbackgrounds:\n  Resources: 5\n  Herd: { dots: 2, from: predator }\nflaws:\n  Prey Exclusion: 3\n");
  expect(sheet.budgets).toEqual({ advantages: { used: 8, limit: 7 }, flaws: { used: 3, limit: 2 } });
  expect(warnings.map((w) => w.code)).toEqual(["over-budget-advantages", "over-budget-flaws"]);
});
test("thin-blood merit and flaw counts must match", () => {
  const r = readSheet("name: A\nclan: Thin-blood\nmerits:\n  Day Drinker: { dots: 1, from: thin_blood }\n");
  expect(r.ok && r.warnings.map((w) => w.code)).toContain("thin-blood-mismatch");
});
test("convictions: both forms, warn above 3", () => {
  const { sheet, warnings } = open("convictions:\n  - conviction: Protect kids\n    touchstone: Ellie\n  - Repay debts\n  - A\n  - B\n");
  expect(sheet.convictions[0]).toEqual({ conviction: "Protect kids", touchstone: "Ellie" });
  expect(sheet.convictions[1]).toEqual({ conviction: "Repay debts", touchstone: null });
  expect(warnings[0].code).toBe("too-many-convictions");
});
test("unknown sections kept in order, silently", () => {
  const { sheet, warnings } = open("notes: hello\nstyle: noir\nhaven:\n  - Loft\n");
  expect(sheet.extras).toEqual([{ key: "notes", value: "hello" }, { key: "style", value: "noir" }, { key: "haven", value: ["Loft"] }]);
  expect(warnings).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/read-advantages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `dotValue(…, 0, 1, 5, …)` for dots. An unknown `from` value is read as `null` (bought) with no warning: counting a misspelt item against the budget is the safe reading.
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): read advantages, flaws, budgets, convictions and extra sections`

### Task 6: Tracking block

**Files:** Create `src/lib/sheet/read-tracking.ts`; Modify `read.ts`; Test `tests/unit/sheet/read-tracking.test.ts`

**Interfaces:** Produces `readTracking(node, attributes, warn): Tracking`. `formula` = Stamina + 3 (health) or Composure + Resolve (willpower). `isValidId(s: unknown): s is string` (`/^kk-[0-9a-f]{6}$/`) exported for Task 7.

- [ ] **Step 1: Write the failing tests**

```ts
test("defaults from attributes", () => {
  const { sheet } = open("attributes:\n  stamina: 3\n  composure: 2\n  resolve: 3\n");
  expect(sheet.tracking).toEqual({ hunger: 1, health: { max: 6, superficial: 0, aggravated: 0, formula: 6 },
    willpower: { max: 5, superficial: 0, aggravated: 0, formula: 5 }, humanity: { rating: 7, stains: 0 },
    experience: { earned: 0, spent: 0 }, id: null });
});
test("hand-set max is kept and noted", () => {
  const { sheet, warnings } = open("tracking:\n  health: { max: 8 }\n");
  expect(sheet.tracking.health).toMatchObject({ max: 8, formula: 4 }); expect(warnings[0].code).toBe("max-differs");
});
test("damage clamps to max, stains to empty humanity boxes", () => {
  const { sheet } = open("tracking:\n  health: { max: 4, superficial: 3, aggravated: 3 }\n  humanity: { rating: 8, stains: 5 }\n");
  expect(sheet.tracking.health).toMatchObject({ superficial: 1, aggravated: 3 }); expect(sheet.tracking.humanity.stains).toBe(2);
});
test("spent above earned warns", () => expect(open("tracking:\n  experience: { earned: 3, spent: 5 }\n").warnings[0].code).toBe("xp-overspent"));
test("id: valid kept, malformed warned and dropped", () => {
  expect(open("tracking:\n  id: kk-7f3a2c\n").sheet.tracking.id).toBe("kk-7f3a2c");
  const r = open("tracking:\n  id: [1]\n"); expect(r.sheet.tracking.id).toBeNull(); expect(r.warnings[0].code).toBe("bad-id");
});
test("experience.log is an allowed extension", () => expect(open("tracking:\n  experience: { earned: 1, spent: 0, log: [a] }\n").warnings).toEqual([]));
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/read-tracking.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Aggravated is clamped first, then superficial to `max − aggravated` (the app-side overflow rule lives in the editor, not the reader).
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): read the tracking block with defaults and clamps`

### Task 7: Comment-preserving editor

**Files:** Create `src/lib/sheet/edit.ts`; Test `tests/unit/sheet/edit.test.ts`

**Interfaces:**
- Consumes: `readSheet`, `canonicalKey`, `isValidId`, `ATTRIBUTES`, `SKILLS`.
- Produces (each takes the current text and returns new text; text in, text out keeps callers simple):
  - `setTracked(text: string, field: "hunger" | "humanity.rating" | "humanity.stains" | "experience.earned" | "experience.spent", value: number): string`
  - `setTrack(text: string, track: "health" | "willpower", counts: { superficial: number; aggravated: number }): string`
  - `setTrackMax(text: string, track: "health" | "willpower", max: number): string`
  - `setTrait(text: string, group: "attributes" | "skills", key: string, value: number): string` — when stamina/composure/resolve change, also move the matching `max` if (and only if) the stored max equalled the old formula.
  - `ensureId(text: string, newId?: () => string): { text: string; id: string }` — keeps a valid id, else writes `tracking.id`.
  - `newId(): string` — `kk-` + 6 hex from `crypto.getRandomValues`.
- Rules: find an existing key by `canonicalKey` and edit that node; create missing maps/keys with canonical names; a missing top-level section is inserted at its template position (template order: sheet, name, clan, predator_type, generation, blood_potency, sire, concept, ambition, desire, attributes, skills, specialties, disciplines, merits, backgrounds, loresheets, flaws, convictions, tracking), after the nearest earlier template section present, else at the end; `tracking` always last among known sections. Preserve BOM and line endings (detect `\r\n`, convert back after `toString()`; re-add a leading BOM). Use `toString({ lineWidth: 0 })` so long lines are not re-wrapped.

- [ ] **Step 1: Write the failing tests**

```ts
const base = "# my vampire\nname: Ana   # she/her\nclan: Brujah\nattributes:\n  Stamina: 2   # tough\n";
test("only the edited value changes", () => {
  const out = setTracked(base + "tracking:\n  hunger: 1  # fed\n", "hunger", 3);
  expect(out).toBe(base + "tracking:\n  hunger: 3  # fed\n");
});
test("missing tracking block is appended at the end", () => {
  expect(setTrack(base, "health", { superficial: 1, aggravated: 0 })).toBe(base + "tracking:\n  health:\n    superficial: 1\n    aggravated: 0\n");
});
test("odd spelling edits that line, no duplicate key", () => {
  const out = setTrait(base, "attributes", "stamina", 3);
  expect(out).toContain("  Stamina: 3   # tough\n"); expect(out).not.toMatch(/^\s*stamina:/m);
});
test("flow maps stay flow", () => {
  const t = base + "tracking:\n  health: { max: 5, superficial: 0, aggravated: 0 }\n";
  expect(setTrack(t, "health", { superficial: 2, aggravated: 1 })).toContain("health: { max: 5, superficial: 2, aggravated: 1 }");
});
test("max follows the formula only when it matched", () => {
  const follows = setTrait(base + "tracking:\n  health: { max: 5 }\n", "attributes", "stamina", 3);
  expect(follows).toContain("max: 6");
  const kept = setTrait(base + "tracking:\n  health: { max: 8 }\n", "attributes", "stamina", 3);
  expect(kept).toContain("max: 8");
});
test("new section goes to its template place", () => {
  const out = setTrait("name: A\nclan: B\nconvictions: [X]\n", "skills", "brawl", 2);
  expect(out).toBe("name: A\nclan: B\nskills:\n  brawl: 2\nconvictions: [X]\n");
});
test("BOM and CRLF survive an edit", () => {
  const out = setTracked("﻿name: A\r\nclan: B\r\ntracking:\r\n  hunger: 1\r\n", "hunger", 2);
  expect(out).toBe("﻿name: A\r\nclan: B\r\ntracking:\r\n  hunger: 2\r\n");
});
test("ensureId keeps a valid id and adds one otherwise", () => {
  expect(ensureId("name: A\nclan: B\ntracking:\n  id: kk-000aaa\n").id).toBe("kk-000aaa");
  expect(ensureId("name: A\nclan: B\n", () => "kk-123abc")).toEqual({ id: "kk-123abc", text: "name: A\nclan: B\ntracking:\n  id: kk-123abc\n" });
});
test("edits never break a file readSheet accepts", () => {
  expect(readSheet(setTrackMax(base, "willpower", 7)).ok).toBe(true);
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/edit.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `parseDocument` + `YAMLMap.items` lookup by `canonicalKey(String(pair.key))`, `doc.createNode` for new nodes, and splicing `doc.contents.items` for section placement. If an exact-string expectation fails only on whitespace that `yaml` normalises, record a ruling and loosen that one assertion to `toContain`; never accept a changed comment or reordered key.
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): comment-preserving edits and character ids`

### Task 8: Re-import matching (option B)

**Files:** Create `src/lib/sheet/match.ts`; Test `tests/unit/sheet/match.test.ts`

**Interfaces:** Produces
```ts
export interface StoredRef { storageKey: string; id: string; name: string }
export type MatchDecision =
  | { kind: "new" }                                  // store as new; ensureId adds/keeps id
  | { kind: "replace"; storageKey: string }          // same id, same name
  | { kind: "ask-renamed"; storageKey: string; oldName: string }; // same id, different name
export function matchImport(sheet: Sheet, stored: readonly StoredRef[]): MatchDecision;
export function asNewCopy(text: string): string; // for "New" after ask: replaces tracking.id with newId()
```

- [ ] **Step 1: Write the failing tests** — four cases from the spec: no id → new; id + same name → replace; id + different name → ask-renamed with oldName; id unknown → new (and the id is kept: `ensureId` on that text returns the same id). Plus `asNewCopy` returns text whose `readSheet` id differs and is valid. Name comparison is exact after trimming.
- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/match.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `feat(sheet): match re-imported files by id`

### Task 9: Shared fixtures

**Files:** Create `schema/sheet-fixtures/README.md` and these cases, each with `input.yaml` plus `expected.json` (the `Sheet` as JSON) and `warnings.json` (`[{ "code", "path", "line" }]`), or `error.txt` (`line: N` on line 1, then the message): `minimal`, `full-toreador` (Marguerite Vale from `docs/mockups/src/engine.js`, every section), `thin-blood`, `caitiff`, `odd-spelling`, `bad-numbers`, `over-budget`, `hand-set-max`, `extras`, `bom-crlf`, `err-no-name`, `err-duplicate-key`, `err-tab-indent`. Test: `tests/unit/sheet/fixtures.test.ts`.

**Interfaces:** Produces the fixture layout Task 10 reads. `doc` is not part of `expected.json`.

- [ ] **Step 1: Write the runner test**: for each folder, `readSheet(input)` must equal `expected.json` / `warnings.json` (comparing `code`, `path`, `line` only), or fail with the `error.txt` line and a message containing its text.
- [ ] **Step 2: Write the inputs; generate the first `expected.json`/`warnings.json` by running `readSheet` once (`npx tsx scripts/sheet-fixtures.ts --write`), then read every generated file by hand against the spec before keeping it.** A generated value that disagrees with the spec is a bug in Tasks 2-6: fix the code, not the fixture.
- [ ] **Step 3: Run** `npx vitest run tests/unit/sheet/fixtures.test.ts`. Expected: PASS, 13 cases.
- [ ] **Step 4: Commit** `test(sheet): shared YAML fixtures`

### Task 10: Template, guide, agent context

**Files:** Create `templates/character.yaml`, `docs/CHARACTER-FORMAT.md`; Modify `docs/AGENT-CONTEXT.md` (point the "character format" lines at the new spec and guide; mark Progeny as retiring in part 2); Test `tests/unit/sheet/template.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
const tpl = readFileSync("templates/character.yaml", "utf8");
test("template with name and clan filled opens with no warnings", () => {
  const r = readSheet(tpl.replace(/^name:.*$/m, "name: Test").replace(/^clan:.*$/m, "clan: Brujah"));
  expect(r.ok && r.warnings).toEqual([]);
});
test("template has no id and keeps the recommended order", () => {
  expect(tpl).not.toMatch(/^\s*id:/m);
  const order = ["name:", "clan:", "attributes:", "skills:", "disciplines:", "merits:", "flaws:", "convictions:", "tracking:"];
  const at = order.map((k) => tpl.search(new RegExp(`^#?\\s*${k}`, "m")));
  expect(at).toEqual([...at].sort((a, b) => a - b)); expect(at.every((i) => i >= 0)).toBe(true);
});
test("the guide's examples all open", () => {
  const md = readFileSync("docs/CHARACTER-FORMAT.md", "utf8");
  const blocks = [...md.matchAll(/```yaml\n([\s\S]*?)```/g)].map((m) => m[1]);
  expect(blocks.length).toBeGreaterThan(3);
  for (const b of blocks) { const t = /^name:/m.test(b) ? b : "name: X\nclan: Brujah\n" + b; expect(readSheet(t).ok).toBe(true); }
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/sheet/template.test.ts`. Expected: FAIL, files missing.
- [ ] **Step 3: Write the template** (every section in recommended order, optional ones commented out, one-line own-words comment each; `name:` and `clan:` blank) **and the guide** (for someone new to VtM: what a YAML file is in two sentences, required vs optional, order does not matter, one short section per sheet section with a `yaml` example, short vs long forms, brackets not colons in names, the tracking block and "the app adds `id`; don't change it", export → edit → import). Own words only, no book text.
- [ ] **Step 4: Run** the folder. Expected: PASS.
- [ ] **Step 5: Commit** `docs: YAML character template and newcomer guide`

### Task 11: Python checker

**Files:** Create `python/pyproject.toml` (deps `ruamel.yaml>=0.18`, `pytest>=8`), `python/kk_sheet/__init__.py`, `python/kk_sheet/read.py` (reads `../src/lib/sheet/data/rules.json` by path; no copy), `python/tests/test_fixtures.py`.

**Interfaces:** `read_sheet(text: str) -> dict` returning `{"ok": True, "sheet": {...}, "warnings": [{"code","path","line"}]}` or `{"ok": False, "error": {"message", "line"}}`, with the same keys as `Sheet` (camelCase, to compare directly with `expected.json`). Use `YAML(typ="rt")` with `version=(1, 2)` and `allow_duplicate_keys=False`; line numbers from `.lc` (0-based → add 1).

- [ ] **Step 1: Write the failing test**: parametrised over `../schema/sheet-fixtures/*`, assert the sheet equals `expected.json`, warning `(code, path, line)` lists equal `warnings.json`, or the error line equals `error.txt`'s.
- [ ] **Step 2: Run** `cd python; python -m pytest -q`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `read_sheet` mirroring Tasks 2-6 (reading and validation only; no editor).
- [ ] **Step 4: Run** `cd python; python -m pytest -q`. Expected: 13 passed. Then `npm test` from the app folder: all green (Progeny tests included; nothing was removed).
- [ ] **Step 5: Commit** `test: Python checker for the YAML fixtures`

---

Final check for the whole plan: `npm run lint && npm run typecheck && npm test` and `cd python; python -m pytest -q` all pass.
