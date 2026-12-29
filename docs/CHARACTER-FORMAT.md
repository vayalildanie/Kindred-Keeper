# Writing a KindredKeeper character

This guide is for someone new to Vampire: The Masquerade (5th Edition) who wants to write a character sheet that KindredKeeper can open. You can start from an empty file and copy in the parts below, or copy `templates/character.yaml` and fill in the blanks.

## What the file is

A character is one plain-text file ending in `.yaml`. YAML is a simple way of writing "label: value" lines; indenting a line by two spaces puts it inside the line above. Lines starting with `#` are notes for you and are ignored. Edit the file in any text editor (Notepad, VS Code, a notes app on your phone).

Three rules cover almost every mistake:

- Indent with **spaces**, never tabs.
- Put a space after every colon: `strength: 2`, not `strength:2`.
- Don't put a colon inside a name. Use brackets for detail instead: `Contacts (Police): 2`.

## The required lines

```yaml
sheet: 2.0
name: Marguerite Vale
clan: Toreador
disciplines:
  animalism:
    dots: 0
  auspex:
    dots: 0
  blood_sorcery:
    dots: 0
  celerity:
    dots: 0
  dominate:
    dots: 0
  fortitude:
    dots: 0
  obfuscate:
    dots: 0
  oblivion:
    dots: 0
  potence:
    dots: 0
  presence:
    dots: 0
  protean:
    dots: 0
  thin_blood_alchemy:
    dots: 0
```

That is a valid character: the `sheet:` line saying which KindredKeeper version the file is for, a name, a clan, and every Discipline listed (0 dots for any you haven't learned). Everything else is optional and has a default, so you can grow the sheet one section at a time.

**Order does not matter.** You can write the sections in any order, and the app never reorders them. Inside a list (such as powers or convictions) your order is kept for display only.

**Spelling of section and stat names is forgiving.** Capitals and spaces don't matter: `Animal Ken`, `animal ken` and `animal_ken` are the same skill. Write each stat only once, though: two spellings of the same stat stop the file from opening.

## Who they are

```yaml
predator_type: Siren      # how they hunt for blood
generation: 12            # steps away from the first vampire; 4 to 16
blood_potency: 1          # strength of their blood; generation sets the range
sire: Celeste Duval       # the vampire who turned them
concept: Torch singer who never left the stage
ambition: Own the city's best jazz club     # long-term goal
desire: Hear my old song on the radio       # what they want tonight
```

- **Clan** is the vampire family they belong to. It decides which three disciplines come naturally to them. KindredKeeper knows the 14 clans plus **Caitiff** (no clan) and **Thin-blood** (very weak blood). Any other name still opens, with a note.
- **Predator type** is how they feed. It gives one specialty and one Discipline dot: a Siren, for example, takes Seduction and a dot of Fortitude or Presence. The app doesn't add them for you, but its notes say when the specialty is missing. A Thin-blood has no predator type.
- **Generation** says how low and how high Blood Potency can go:

| Generation | Blood Potency |
| --- | --- |
| 4th | 5 to 10 |
| 5th | 4 to 9 |
| 6th | 3 to 8 |
| 7th | 3 to 7 |
| 8th | 2 to 6 |
| 9th | 2 to 5 |
| 10th, 11th | 1 to 4 |
| 12th, 13th | 1 to 3 |
| 14th to 16th | 0 |

- **Blood Potency** left blank is the allowed number closest to 1. A Thin-blood is always 0, of the 14th to 16th generation. With no generation, any number from 0 to 10 will do. The app works out its effects for you.
- A number outside its range is kept as you wrote it, with a note. In the app, unlock the character and set the generation on Powers; while playing or spending experience it can't change.

## Attributes and skills

```yaml
attributes:
  strength: 1
  dexterity: 3
  stamina: 2
  charisma: 4
  manipulation: 3
  composure: 3
  intelligence: 2
  wits: 2
  resolve: 2
skills:
  performance: 3
  persuasion: 3
  animal_ken: 1
```

- **Attributes** are natural talents, rated 1 to 5 dots. Any you leave out count as 1.
- **Skills** are trained abilities, rated 0 to 5. List only the ones you have; the rest count as 0. There are 27 skills (the template lists them all).
- Dots are written as plain numbers. A value that isn't a whole number (`lots`, `2.5`) is treated as the default and the app tells you which line to fix.

## Specialties

```yaml
specialties:
  performance: [Singing]
  persuasion: [Seduction, Bargaining]
```

A specialty is a narrower focus inside a skill you have dots in. Write one or several in square brackets.

- **A skill holds one specialty per dot.** Craft holds up to 5, whatever its dots. More than that are kept, with a note.
- **Your predator type gives one of them.** A Siren takes Seduction, under `persuasion` or `subterfuge`. If it's missing, the app says so under **Notes on your file** (on Core, Powers and Story); **Notes on Your File** under More → Settings turns those notes off on that device.
- In the app, unlock the character and double-click (or press and hold) the skill's name on Core to add or remove them. That's free, unless you are spending experience: then each costs 3 XP, except the first one in Academics, Craft, Performance or Science once that skill has a dot.

## Disciplines

```yaml
disciplines:
  # … every other Discipline, each with dots: 0 …
  auspex:
    dots: 1
  presence:
    dots: 2
    powers:
      - Awe
      - name: Lingering Kiss
        level: 2
        note: what it does, in my own words
```

Disciplines are a vampire's blood powers, each rated 0 to 5 dots.

- **Every file lists all 12** (Animalism, Auspex, Blood Sorcery, Celerity, Dominate, Fortitude, Obfuscate, Oblivion, Potence, Presence, Protean, Thin-blood Alchemy), each with a `dots:` line under it. Write `dots: 0` for any you haven't learned. The template already lists them all.
- Under a Discipline, add the **powers** you chose. A power can be just its name, or a small block with `level`, `pool` (the dice you roll, e.g. `Wits + Obfuscate`), `rouse` (how many Rouse checks it costs), `requires` and a `note`.
- Blood Sorcery has **rituals**, Oblivion has **ceremonies**, and Thin-blood Alchemy has **formulae** and a **method**, each as a list under that discipline. Each item can be just a name, or a small block with `name`, `level` and `note`.
- A Discipline your Storyteller made up can go after the 12, written the same way.

```yaml
disciplines:
  blood_sorcery:
    dots: 1
    rituals: [Ward against Ghouls]
  thin_blood_alchemy:
    dots: 1
    method: Athanor Corporis
    formulae:
      - name: Far Reach
        level: 1
```

The app won't open a file whose Disciplines section breaks these rules, and it says what to fix:

```text
auspex: 1                 the old short form: write auspex: with dots: 1 on the line under it
presence:                 needs a dots: line
(animalism left out)      "Disciplines missing: Animalism" — list all 12
```

A discipline outside your clan's three is never refused. While editing is unlocked, the Powers page notes it ("Not one of Toreador's Disciplines"). **Notes on your file** lists it too once it has dots, unless your predator type offers it: a Siren's Presence gets no note there, but still costs the out-of-clan price.

### When the app picks a power for you

When you take a new dot on the Powers page, the app asks which power it buys, from its bundled power list, and for
Blood Sorcery, Oblivion and Thin-blood Alchemy also a free ritual, ceremony or formula. Each time a power or rite
changes, the app **rewrites the whole `disciplines:` section in one fixed layout**, so it always reads the same way:

```yaml
disciplines:
  animalism:
    dots: 0
  # … the 12 in this order, then your Storyteller's own …
  dominate:
    dots: 2
    powers:
      - name: Cloud Memory
        level: 1
      - name: Dementation
        level: 2
        requires: Obfuscate 2
```

- `dots:` comes first, then any other line you wrote (such as `method:`), then the lists. Powers are sorted by
  level; one without a level goes last. Every field you added (`note`, `pool`, …) is kept.
- An **amalgam** (a power that needs a second Discipline) gets `requires:` naming what it needs.
- Comments on their own line inside `disciplines:` are not kept once the app rewrites it; a comment at the end of a
  line is. Everything outside the section stays as you wrote it.
- Names follow the power list exactly ("Oblivion's Sight"). A power the list doesn't know still opens; the Powers
  page marks it "not in the list".

## Advantages and flaws

```yaml
merits:
  Iron Gullet: 3
backgrounds:
  Contacts (Criminal): 3
  Herd:
    dots: 2
    from: predator
    note: blood-bank night shift
loresheets:
  Week of Nightmares: 1
flaws:
  Prey Exclusion (Mortals): 1
```

- **Merits** are personal strengths, **backgrounds** are things and people they have, **loresheets** tie them to a piece of the setting, and **flaws** are drawbacks. Each is `Name: dots` (1 to 6); the names are yours to choose. In the app, unlock the character and double-click (or press and hold) one on Story to change its name or dots.
- For a note, or for dots that came from somewhere else, use the long form with `dots`, and optionally `from` (`predator`, `clan_curse`, `thin_blood` or `play`) and `note`. The app writes `play` on anything you add while spending experience.
- The app shows how many dots each card adds up to, wherever they came from. There's no limit on the total.
- **In a roll:** while the character is locked, tap a name on Story, or type it: `(resolve, iron gullet)`. Merits, backgrounds and loresheets add their dots. Flaws subtract theirs, and a pool never drops below 1 die.
- **Words in brackets are a note for you**, not part of the name you type: `Prey Exclusion (Mortals)` is `prey exclusion`. Capitals and hyphens don't matter.
- When two entries share a name (`Contacts (Police)` and `Contacts (Press)`, or `haven` and `Haven`), the typed name means the one spelled with a capital first and spaces, not hyphens; if that doesn't settle it, the first listed. Tapping the other puts its number in the roll. A name that is also a skill, attribute or Discipline always means that instead.

## Convictions

```yaml
convictions:
  - conviction: Never harm a child
    touchstone: Ellie, my niece
  - Always repay a debt
```

Convictions are the one to three personal rules the character holds on to. Each is usually anchored by a **touchstone**, a living person who reminds them why. A conviction without a touchstone yet is written as a single line. In the app, unlock the character and use **Add a conviction** or **Remove** on Story.

## Your own sections and Notes

```yaml
haven: A loft above the bakery
notes: |
  Anything you like,
  on as many lines as you need.
```

`notes:` is your play journal, shown at the top of the Story page and editable in every mode (locked, unlocked, and spending XP): **Shift+Enter** adds a line and **Enter** finishes editing (on touch screens Enter adds a line, and tapping outside finishes), and changes save immediately to your YAML file without entering undo history. Structured (map/list) `notes:` from older files stay read-only in the app. Any other section KindredKeeper doesn't know (like `haven:` above) is kept as written and shown on Story.

On Story, **Concept, Sire, Ambition, Desire**, and **Predator Type** (picker restricted to the 18 listed types; imported custom names stay read-only unless replaced or cleared) are editable only in ordinary unlocked editing. **Merits, Backgrounds, Loresheets, and Flaws** can be added and removed in unlocked or spending mode. In ordinary editing both are free. While spending, a new advantage costs 3 XP per dot and a new flaw 0; removing something added in the same session refunds it, and removing anything older gives nothing back.

## Play tracking

```yaml
tracking:
  hunger: 1
  health:    { max: 5, superficial: 0, aggravated: 0 }
  willpower: { max: 5, superficial: 0, aggravated: 0 }
  humanity:  { rating: 7, stains: 0 }
  experience: { earned: 15, spent: 15 }
```

This block holds the values that change during play. Keep it near the end (only the app's receipts come after it); the app updates it as you tap.

- **Hunger** (0 to 5) is how badly they need blood; it starts at 1.
- **Health** and **Willpower** each have a maximum and two kinds of damage: **superficial** (light) and **aggravated** (serious). Health max is Stamina + 3 and Willpower max is Composure + Resolve; leave `max` out to use that. If something raises it, write your own number and the app keeps it (with a small note that the formula says otherwise).
- **Humanity** (0 to 10, usually 7 to start) is how much of their human self remains; **stains** mark guilt that hasn't settled yet.
- **Experience** is what they have **earned** and **spent**.
- The first time the app saves your character it adds an `id:` line here. The app adds this; don't change it. It lets the app recognise the same character when you import an edited copy.

## Receipts

```yaml
receipts:  # written by KindredKeeper; newest last, 30 at most
  - no: 1
    time: "2026-12-07T21:15"
    kind: "roll"
    input: "(dex + stealth) diff 2"
    result: "Success: 2 successes vs 2"
    roll: { difficulty: 2, rerolled: false, dice: [7, 3, "h10"] }
  - no: 2
    time: "2026-12-07T21:16"
    kind: "rouse"
    input: "rouse"
    result: "Rouse 4: fail. Hunger 1 → 2"
    changes: { "hunger": [1, 2] }
    rouse: { dice: [4], hunger_before: 1, hunger_after: 2 }
```

The app keeps its receipts here: your rolls, your taps, each stretch of editing and each session of spending experience, with what each one changed (`changes`: the value before and after). When powers or rites change, `changes` holds the whole list before and after, under a path like `disciplines.dominate.powers`. That is how `undo` still works after you reload the page, or export the character and import it somewhere else. Only the newest 30 are kept.

You don't write this section, and you don't need to read it. Leave it at the end of the file. If you delete it, the character still opens; you only lose the receipts. If a receipt is damaged, the app tells you and skips it. To export a character without its receipts, turn off **Include Receipts** under More → Settings.

## Which version a file is for

The first line, `sheet: 2.0`, says which KindredKeeper version the file is written for. Leave it as the template has it. Files marked `sheet: 1.05` up to `sheet: 2.0` open. A file written for an older version (`sheet: 1.04` or older, `sheet: kindredkeeper/1`, or no `sheet:` line) doesn't open any more: the app says which version the file is for, and you copy your character into the new template. A file for a newer version than your app asks you to reload the app to update.

Your browser keeps its own copy of each character, and clearing its data removes it. Keep your `.yaml` files: they are your copy of the character.

## Changing a character later

KindredKeeper has no text editor of its own. To change something the app's buttons don't cover:

1. **Export** the character from the More page; you get a `.yaml` file.
2. **Edit** it in any text editor and save.
3. **Import** it again. If the file has the same `id` and name, it replaces the old copy. If you renamed the character, the app asks whether it is the same character or a new one.

If the file has a mistake that stops it opening, the app shows the line number and keeps nothing, so you can fix it and import again.

---

Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit worldofdarkness.com.

This app is not published, endorsed, or specifically approved by Paradox Interactive. For more about the World of Darkness fan content policy visit worldofdarkness.com/dark-pack.
