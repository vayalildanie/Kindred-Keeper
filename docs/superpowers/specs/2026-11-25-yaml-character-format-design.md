# KindredKeeper YAML character format: design

> **Partly replaced (2026-12-02):** the `sheet:` line and the Disciplines section follow
> `2026-12-02-format-1.04-design.md` now (`sheet: 1.04`, all 12 Disciplines with `dots:`, no short form).

Status: approved by the user, 2026-11-29. Replaces the Progeny JSON contract (`progeny_1.0.2`) as the character format.

## Intent

A Vampire: The Masquerade 5th Edition character is one YAML file that a person new to VtM can write by hand. They can start from an empty file plus a short guide, or from a commented template, and the app can open the file, track play on it and save it back. The current Progeny JSON model is hard to read, names things wrongly (`disciplines[]` holds powers), and has no home for several V5 rules (Backgrounds versus Merits, Thin-blood Alchemy, Bane Severity). We are starting fresh: no backward compatibility with Progeny files. The user will rewrite the existing nine sample characters in the new format.

Terms follow the "V5 sheet minimum" section of `docs/AGENT-CONTEXT.md`.

## Goals

- A newcomer can write a valid character with only `name` and `clan`, then grow it section by section.
- The file reads like a character sheet: plain words, dots as numbers, one obvious place for each thing.
- One file holds the whole character, including play tracking (Hunger, damage, Humanity, XP) in a block at the bottom.
- The file is open for extension: any extra section is kept and shown, never rejected.
- The app can edit and save the file without destroying the writer's comments, ordering or layout.
- Fully local, low latency, PWA (non-negotiables in `AGENT-CONTEXT.md` still apply).

## Non-goals

- Reading, writing or round-tripping Progeny JSON. Its import/export, migrations and fixtures are retired.
- Shipping rules text, power descriptions or merit/flaw catalogues (Dark Pack: names and numbers only).
- A guided creation wizard. The template and guide are the creation path for now.
- Enforcing creation budgets. They are shown as guidance only.

## Anti-goals (would count as failure even if it "works")

- A newcomer gets a blocking error for something optional.
- Saving from the app strips comments, reorders sections or rewrites hand-written short forms into long forms.
- The rules refuse a legal V5 character (for example an out-of-clan predator discipline dot).

## Approaches considered

- **A. YAML wrapper around Progeny.** Swap the parser at the file edges and keep the Progeny model. Cheap (about a day), but keeps the confusing names and the rule gaps.
- **B. New KindredKeeper model with YAML as its native format. (Chosen by the user.)** Clear V5 names, room for the missing rules. Costs a work package: new schema, validators, fixtures and screen wiring. The user then ruled out any Progeny importer.
- **C. New model with two-way Progeny export.** Every new field needs a lossy mapping back. Rejected: the user does not need to send characters back to Progeny.

No existing V5 project using YAML was found. The nearest prior art is WoD charsheets for Obsidian (V20, YAML inside Fantasy Statblocks), whose field names do not carry over.

## Decisions made with the user

1. YAML replaces Progeny JSON entirely; no backward compatibility.
2. One file per character, play tracking in a `tracking:` block at the bottom.
3. The tracking block stores maximums for Health and Willpower. The app updates them when the attributes they derive from change; a hand-set value that differs from the formula is kept and shown with a note (powers and merits can raise them).
4. Humanity lives in the tracking block (rating plus stains).
5. Merits, Backgrounds, Loresheets and Flaws each get their own section, `Name: dots` short form, details in brackets in the name, long form with `dots`, `from`, `note`.
6. Only `name` and `clan` are required. Everything else is optional with defaults.
7. Disciplines are never refused. Out-of-clan disciplines are marked with a badge and priced at the out-of-clan XP rate (approach A of three).

## The format

### Ordering rules

- **Key order never changes meaning.** Sections and keys can appear in any order.
- **List order is kept** and used for display (powers, convictions, formulae) but has no rules meaning.
- The template sets a recommended reading order: identity, attributes, skills, specialties, disciplines, advantages, flaws, convictions, extra sections, `tracking` last.
- When the app adds a missing section it inserts it at its template position; it never reorders what the writer wrote.

### Names and spelling

- Section and stat keys are lowercase. Multi-word stats use underscores (`animal_ken`, `blood_sorcery`, `thin_blood_alchemy`). The reader also accepts spaces and any capitalisation (`Animal Ken`) and treats them as the same key. The app writes the canonical form only for keys it adds.
- Merit, background, loresheet, flaw, power, ritual and formula names are free text chosen by the writer. Detail goes in brackets: `Contacts (Criminal)`. A colon inside a name needs quotes; the guide tells writers to use brackets instead.
- Clan accepts the 14 clan names plus `Caitiff` and `Thin-blood`, case-insensitive, with aliases (`Ministry`, `The Ministry`, `Banu Haqim`, `Thinblood`). Anything else is accepted as a custom clan with a warning: no clan colour, no in-clan list.

### Sections

| Section | Shape | Default when absent | Range / notes |
|---|---|---|---|
| `sheet` | `kindredkeeper/1` | assumed current | Written by the app; lets future versions migrate. Optional for writers. |
| `name` | text | **required** | |
| `clan` | text | **required** | See names above. |
| `predator_type` | text | none | Free text, known names recognised. Ignored for Thin-blood with a note. |
| `generation` | integer | none | 4-16. Used only to suggest Blood Potency and thin-blood status. |
| `blood_potency` | integer | 1 (0 for Thin-blood) | 0-10. All effects (surge, mend, bane severity, ...) are looked up, never written. |
| `sire`, `concept`, `ambition`, `desire` | text | none | Narrative. |
| `attributes` | map stat: integer | each unlisted attribute is 1 | 1-5. The nine V5 attributes. |
| `skills` | map skill: integer | each unlisted skill is 0 | 0-5. Writers list only skills with dots. |
| `specialties` | map skill: list of text | none | Warn if the skill has 0 dots. |
| `disciplines` | map discipline: integer **or** long form | none | 0-5. See below. |
| `merits`, `backgrounds`, `loresheets`, `flaws` | map name: integer **or** long form | none | 1-5. See below. |
| `convictions` | list | none | Each item is text or `{conviction, touchstone}`. Warn above 3. |
| `tracking` | map | see below | Always last in the template. |
| anything else | any YAML | — | Kept, shown as a generic section (text, list or table). |

### Disciplines

```yaml
disciplines:
  auspex: 1                     # short form: dots only
  obfuscate:
    dots: 2
    powers:                     # optional; order kept for display
      - Cloak of Shadows        # short form: name only
      - name: Silence of Death  # long form
        level: 1
        pool: Wits + Obfuscate
        rouse: 0
        requires: Auspex 1      # amalgam prerequisite, free text
        note: my own words
  blood_sorcery:
    dots: 1
    powers: [Corrosive Vitae]
    rituals: [Ward against Ghouls]       # only under blood_sorcery
  oblivion:
    dots: 1
    ceremonies: [Gift of False Life]     # only under oblivion
  thin_blood_alchemy:
    dots: 1
    method: Athanor Corporis              # distillation method
    formulae: [Far Reach]                 # only under thin_blood_alchemy
```

- The app knows each clan's three in-clan disciplines (table in the V5 report, stored as a data file flagged "verify against book"). It shows an "out of clan" badge on others and uses the out-of-clan XP multiplier. Nothing is refused.
- Caitiff: no badges, Caitiff XP rate for all. Thin-blood: clan disciplines shown as out of clan; `thin_blood_alchemy` is expected.
- Power entries never carry rules text from the books; `pool`, `rouse` and `note` are what the writer types.
- Warn if a power's `level` exceeds the discipline's `dots`, or if powers outnumber dots.

### Advantages and flaws

```yaml
merits:
  Iron Gullet: 3
backgrounds:
  Contacts (Criminal): 3
  Resources: 1
  Herd:
    dots: 2
    from: predator          # predator | clan_curse | thin_blood | left out = bought
    note: blood-bank night shift
loresheets:
  Week of Nightmares: 1
flaws:
  Prey Exclusion (Mortals): 1
  Enemy (Retainers): 2
```

- Budgets shown as guidance: bought advantages (merits + backgrounds + loresheets without `from`) against 7 dots, bought flaws against 2. Items with `from:` are outside the budget. Thin-blood: count of `from: thin_blood` merits should match flaws (1-3).
- Order inside a section has no meaning.

### Convictions

```yaml
convictions:
  - conviction: Never harm a child
    touchstone: Ellie, my niece
  - Always repay a debt         # a conviction with no touchstone yet
```

### Tracking block

```yaml
tracking:
  hunger: 1
  health:    { max: 5, superficial: 0, aggravated: 0 }
  willpower: { max: 6, superficial: 0, aggravated: 0 }
  humanity:  { rating: 7, stains: 0 }
  experience: { earned: 15, spent: 15 }
  id: kk-7f3a2c                # written by the app; do not change
```

- Defaults when absent: Hunger 1; Health max = Stamina + 3; Willpower max = Composure + Resolve; damage 0; Humanity rating 7, stains 0; experience 0/0.
- When the app changes Stamina, Composure or Resolve it updates the matching `max` only if the old `max` equalled the old formula value. A hand-set `max` stays and gets a "formula says N" note.
- Damage is clamped to `max`; stains to the empty Humanity boxes; spent XP may not exceed earned (warn).
- Optional `experience.log` list for entries is an allowed extension.

## Validation levels

- **Cannot open** (error, shown with the line number): not valid YAML, duplicate keys, missing or empty `name` or `clan`. Nothing else blocks.
- **Opens with warnings:** a dot value that is not a whole number anywhere (`strength: lots`, `Iron Gullet: 2.5`) is treated as its default (attributes 1, everything else 0) and warned; the file text is untouched. An empty value (`strength:` left blank from the template) silently means the default. Quoted numbers (`"3"`) are accepted as numbers. Values out of range (clamped for display, file untouched), unknown clan, unknown attribute or skill name (kept as extra), out-of-clan disciplines, budgets, max mismatch, specialty on a 0-dot skill, more than 3 convictions.
- **Silent:** anything optional left out; unknown extra sections.
- Parse with YAML 1.2 rules so `no`, `yes`, `on`, `off` stay text.

## Saving without damage

- localStorage stores the YAML **text** of each character, not parsed JSON, so comments survive.
- Every app edit is applied to the parsed YAML document in place (comment- and order-preserving API), changing only the touched value. Short forms stay short unless the edit needs the long form (for example adding a note to a merit).
- Export downloads the stored text unchanged. Import reads the file and keeps its text.

### Editing by hand (decided by the user)

- The app has **no built-in YAML text editor**. Its only YAML features are import and export. Hand edits happen in any normal text editor (Notepad, VS Code, a phone notes app): export, edit, re-import.
- Import shows any "cannot open" error with its line number and keeps nothing, so the user can fix the file and import again. Warnings are shown after a successful import.

### Matching a re-imported file (decided by the user: option B)

- The first time the app stores a character, it writes `tracking.id` (a short random tag such as `kk-7f3a2c`) into the text. This is the only line the app adds that the user did not type. The template leaves it out; the guide says "the app adds this; don't change it".
- On import:
  - **No `id`:** a new character. The app adds an `id` when it stores it.
  - **`id` matches a stored character and the name is the same:** replace that character silently.
  - **`id` matches but the name differs:** ask "Same character renamed, or a new one?" "Renamed" replaces it. "New" stores it as a new character with a fresh `id`, which covers a file copied to start another character.
  - **`id` not found on this device:** a new character, keeping the file's `id`.
- An `id` is never shown as a warning and never blocks opening. A malformed `id` (not text) is replaced with a fresh one and warned.
- Rejected: **A** (match by name and always ask) breaks on renames and same-name characters. **C** (always a new copy) piles up duplicates.

## Architecture calls (mine, correct if wrong)

- **TypeScript is the runtime.** Parser: the `yaml` npm package (eemeli/yaml), YAML 1.2, Document API for comment-preserving edits. Validation in TypeScript, shared rules data (clan table, Blood Potency table, XP multipliers) in data files.
- **TypeScript is the reference implementation.** Python is a secondary check of parsing and validation only (parsed result plus warning codes over the shared fixtures), using `ruamel.yaml`. Python does not mirror the editor, so no byte-for-byte output parity between the two YAML libraries is needed. Retire the Progeny-specific modules.
- **Old stored characters:** new storage keys (`kk.sheet.*`), so a stale cached build can never read the new text. On first load, if old `kk.doc.*` Progeny entries exist, a one-time notice offers to download them as raw JSON, then removes them when the user dismisses it. Service-worker cache name already changes per build.
- **XP and budgets in this package:** rules data files plus the out-of-clan badge and budget counts in the validator (with tests). Cost displays wait for the Advance screen (WP8).
- **Fixtures:** a new shared fixture set of `.yaml` inputs with expected parsed results and expected warnings, run by both validators.
- **Retired:** Progeny contract, migrations, import/export of JSON, `schema/progeny.schema.json`, the 35 Progeny fixtures. Kept: storage keys pattern `kk.*`, theming, PWA, screens (rewired to the new model).
- **Rules data** marked unverified (clan table, XP multipliers, budgets) stays editable configuration with an "unverified" flag until checked against the core book.

## Screens in this package (decided by the user: "this round")

Page layout as sketched in `docs/mockups/d-all-screens.html` (structure).

### Visual design (decided by the user: Neon Nocturne)

- **Look:** `docs/mockups/e4-neon.html` is the chosen design; the other four mock-ups are set aside. Gothic clan glow only: drop the gothic/noir `style` setting.
- **Desktop (≥ 900px):** command bar across the top, page rail on the left, roll receipts column on the right. **Phone (< 760px):** floating command pill above bottom page tabs.
- **Rolls print as numbered receipts.** Normal dice are grey tiles that light up on a success. Hunger dice are solid clan-colour tiles. A messy critical gets a striped glowing panel; a bestial failure gets a solid clan-colour panel.
- **New: dice preview before a roll (decided by the user).** While the player types or picks a pool, a toast shows the dice about to be rolled: the total pool, split into normal and Hunger dice, with the Hunger dice marked as able to cause a messy critical or a bestial failure. When the command is sent, the toast fades out (≤ 150ms, opacity only) and the receipt appears. Details left to the builder: an unrecognised command shows no toast, and the toast must not cover the input on phone.

- **Core (change in site):** Hunger (tap drops, Rouse check, feed), Health and Willpower (tap boxes: empty → superficial → aggravated; − / + on max, with the "formula says N" note when hand-set), Humanity rating and stains (− / +), attributes and skills as today. All of these are tracked play values the user wants to change without a text editor.
- **Advance:** experience earned (change in site), spent and left to spend shown. The raise list with costs and spend buttons waits for the later screens.
- **Powers, Story (read-only, "From your file"):** disciplines with dots, powers, rituals and the out-of-clan badge; Blood Potency and its effects; concept, ambition, desire, sire; convictions with touchstones; merits, backgrounds, loresheets and flaws with budget counts; unknown extra sections shown as written. Changing these means export → text editor → import.
- **More:** character list, Import .yaml, Export .yaml, Dark Pack notice. (No style setting: Neon Nocturne with the clan glow only. A `style:` key in a file is kept as an unknown extra section.)
- **Later (unchanged hold until the user says "start screens"):** edit controls on Powers, Story and Advance (add or remove disciplines, powers, merits, flaws; spend XP on raises).

## Deliverables

1. This design (committed once approved).
2. `templates/character.yaml`: a commented template a newcomer fills in, in the recommended order, every optional section present but commented out or empty.
3. `docs/CHARACTER-FORMAT.md`: plain-language guide for someone new to VtM, written so it works with an empty file or with the template. Explains each section in one or two sentences, the short and long forms, what is required, and that order does not matter. Own-words definitions only.
4. Parser, validator and comment-preserving editor in TypeScript; Python mirror; shared YAML fixtures.
5. App wired to the new model: storage, import/export, the Core page editing the tracked values, and read-only Powers, Story and Advance pages as listed under "Screens in this package".
6. The nine sample characters rewritten as YAML (by the user, with help).
7. `AGENT-CONTEXT.md` updated to point at the new format.

## Left to the builder

- Exact data structures, module layout, how warnings are surfaced in the UI.
- Alias list beyond the ones named here.
- Test breakdown, following the existing TDD and latency-test practice.
