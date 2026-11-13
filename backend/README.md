# Progeny interpreter — `progeny_1.0.2`

A Python library and CLI for authoring complete character JSON files. `uv` manages
dependencies and the committed `uv.lock`. Pydantic defines the contract, validates
values, and generates JSON Schema. There is currently no HTTP service.

## Run on Windows

From the repo root:

```powershell
cd backend
uv sync --locked
uv run progeny validate examples/complete.progeny.json
uv run progeny normalize examples/complete.progeny.json -o normalized.json
uv run progeny template -o blank.json
uv run progeny schema -o progeny.schema.json
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

Omit `-o` to print JSON. Diagnostics go to stderr; errors return exit code 1.
Output files are created exclusively: an existing input/output cannot be overwritten.
UTF-8 with or without a BOM is accepted. Generated JSON is UTF-8 without a BOM.

To use the supplied files without changing them:

```powershell
uv run progeny validate "$HOME/Downloads/progeny_tester.json"
uv run progeny normalize "$HOME/Downloads/Rain-progeny.json" -o rain-1.0.2.json
```

Library entry point for a future API:

```python
import json
from pathlib import Path
from kindred_progeny import interpret

result = interpret(json.loads(Path("character.json").read_text(encoding="utf-8-sig")))
document = result.character.model_dump(mode="json")
print(result.warnings)
```

## Contract and version handling

- Accepts `"version": "progeny_1.0.0"`, `"progeny_1.0.1"`, `"progeny_1.0.2"`, and the supplied native
  Progeny export's numeric `11`. Missing and unrecognized versions fail explicitly.
  Numeric versions other than 11 need a verified migration before support is added.
- Emits `progeny_1.0.2`; `sourceVersion` records the original format. Reinterpreting
  normalized JSON is idempotent. The caller's input is never mutated.
- This is our **local extension format**, not a claim of upstream Progeny support.
- Existing top-level names stay familiar: `attributes`, `skills`, `merits`,
  `flaws`, `touchstones`, `disciplines`, `rituals`, etc. New sections are additive.
- Custom fields survive at the root and inside modeled objects, including native
  `customText`, prerequisite lists, `characterVersion`, and predator selections.
  They are preserved, not executed or automatically interpreted as game rules.
- Core and Combat refer to the same `ephemeral` state. The Advance predator label
  uses the same root `predatorType.name`. Repeated headers use the same identity.
- Lists have no fixed slot limit. The crawler's 3 disciplines, 5 advantages, 7
  relationships, etc. describe a blank layout, not character-data restrictions.

## All five surfaces: field map

See [`examples/complete.progeny.json`](examples/complete.progeny.json) for a compact,
populated example. `progeny template` emits the full default skeleton, including
all 9 attribute and 27 skill keys and the presentation-copy dictionary.

| Surface | JSON fields |
| --- | --- |
| Identity | `name`, `sheetNumber`, `clan`, `concept`, `subtitle`, `sect`, `city`, `generation`, `bloodPotency`, `predatorType.{name,summary}`, `description`; also `player`, `sire`, `chronicle` |
| Attributes / skills | `attributes.<stable key>`, `skills.<stable key>`, `skillSpecialties[]` with `skill` and `name` |
| Core disciplines | `disciplineLevels.<discipline>` for actual dots; `disciplineSummaries.<discipline>` for free text |
| Vitals | `maxHealth`, `willpower` (optional capacity overrides), `humanity`; `ephemeral` for Hunger, damage and stains |
| Bane / compulsion | `bane` and `compulsion`, each `{name, text}`; a plain string is also accepted |
| Advantages / flaws | `merits[]`, `flaws[]`: `{name, level, summary, description, levelDescriptions}`; optional `levelDescriptions` maps rating strings to text |
| Convictions / touchstones | Independent `convictions[]` strings; `touchstones[]` with `name`, `description`, and linked `conviction` text |
| Motivations | `ambition`, `desire` |
| Powers | `disciplines[]` (a list of **powers**, per upstream naming), `rituals[]`, `ceremonies[]`; each has `discipline`, `name`, `level`, `dicePool`, `rouseChecks`, `cost`, `summary`, `description`, `requiredTime`, `ingredients` |
| Powers notes | `powers.notes` |
| Story | `story.history`, `appearance`, `haven`, `relationships[]` with `name/role/note`, `tenets`, `coterie` |
| Experience | `advance.xpTotal`, `xpSpent`, `xpLog[]` (`xpAvailable` is accepted and checked, never emitted) with `date/bought/cost` |
| Advancement / inventory | `advance.planned`, `inventory`, `resonance`, `feeding[]` with `night/prey/hunger`, `notes` |
| Combat | `combat.pools.{close,ranged,defense,alert}`, `combat.reference`, `combat.notes`; readouts and trackers derive from the shared character/vitals fields |
| Per-sheet copy overrides | `text` dictionary (overrides only; defaults live in `schema/copy.json`): e.g. `text["core.attributes"]`, `text["attributes.strength"]`, `text["powers.ritualGuide"]`, `text["combat.reminder"]` |

`summary` is the short power effect; `description` can contain the full effect.
An eventual renderer should show both when populated, not discard one. Independent
convictions and touchstone-linked convictions are separate inputs; render both.
Text is plain Unicode with newlines, not HTML. A literal `<insert text>` stays text.

### Defaults and precedence

- Missing attributes default to 1; skills to 0; Humanity to 7; Blood Potency to 1;
  Hunger to 0. Partial trait dictionaries fill only absent keys.
- Ratings require integers 0–5; Humanity/Blood Potency 0–10. Booleans, numeric
  strings, and out-of-range ratings are errors, not silently coerced or clamped.
  Trait distributions are guidance, not validation constraints.
- `maxHealth`/`willpower` are optional overrides and stay `null` when omitted; they are
  never filled in. Use `Character.health_capacity()` (Stamina + 3) and
  `Character.willpower_capacity()` (Composure + Resolve), which return an explicit value
  (including zero) when one is set. Capacity is bounded to 100 boxes.
- `ephemeral` has `hunger`, `superficialDamage`, `aggravatedDamage`,
  `superficialWillpowerDamage`, `aggravatedWillpowerDamage`, `humanityStains`.
  These are already-marked damage counts; the interpreter does not halve damage.
  Damage cannot exceed capacity; stains cannot exceed empty Humanity boxes.
- Legacy root `hunger` moves to `ephemeral.hunger`; native `experience` moves to
  `advance.xpTotal`; `ephemeral.experienceSpent` to `advance.xpSpent`; root `notes`
  to `advance.notes`. Conflicting duplicate values are errors rather than data loss.
- XP Available is Total − Spent and is not emitted. An explicitly inconsistent Available or Spent >
  Total is an error. The ledger is descriptive and does not double-charge XP.
- `generation` accepts either a number or text such as `"Fledgling"`, unchanged.
- Explicit `disciplineLevels` win. Native `official:` prefixes normalize away.
  Missing levels infer from the highest listed power level with a diagnostic,
  **never** the number of powers. Custom discipline names are retained.
- `cost` defaults from Rouse checks when absent/null; explicit text or `""` wins.
- `subtitle` defaults to clan + concept when absent/null; an explicit empty string
  stays empty. `theme` defaults from the clan and must be `noir`, `gothic`, or one
  of the existing 16 `clan-*` IDs. CSS owns the actual colors and seals.
- Missing/unknown clans use Noir unless a valid theme is explicitly supplied.
  Clan is never inferred from description prose. Blake's explicit Ventrue value
  wins even though the description mentions Toreador; that needs an author decision.
- `text` holds per-sheet overrides only (default `{}`); default copy lives in
  `schema/copy.json`. Empty strings deliberately hide default copy. Extra string keys are
  preserved. Migrating from 1.0.1 drops `text` entries equal to the old defaults.
- `powers.groupHeadings` optionally overrides a discipline's heading, keyed by discipline ID.
- `predatorType.name` is the only predator source. A root `predator` or
  `advance.predatorType` moves into it (with a warning) when the name is empty or absent,
  is dropped when equal, and is an error when both are non-empty and different.
- The JSON Schema is committed at `schema/progeny.schema.json`; regenerate it with
  `uv run progeny schema --force -o ../schema/progeny.schema.json`.
- Bane/compulsion text defaults to empty: supply the wording you actually want.
  A native `clanBane: "default"` selector is preserved as metadata, not mistaken
  for the actual bane text or expanded into an assumed rules database.

## Frontend boundary

The Next.js app still uses its existing browser-local `Sheet` and legacy importer.
The new `story`, `advance`, `combat`, `text`, and richer Core fields are validated
by Python but **are not wired into the browser importer yet**. Do not use that
importer for a lossless 1.0.2 round trip. This milestone establishes the Python
contract and separately verifies the five frontend pages.

The next integration step is one typed adapter from this document to editable UI
state, with lossless export. Add an HTTP layer only if browser-to-Python calls are
needed. Avoid maintaining a second independent version interpreter in TypeScript.
