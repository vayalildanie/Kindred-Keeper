# Discipline Powers Context Doc

The rules and notes behind KindredKeeper's power list: every Discipline power, Blood Sorcery ritual, Oblivion
ceremony and Thin-blood Alchemy formula the app may offer. **The list itself is
[`data/powers/powers.yaml`](../data/powers/powers.yaml)** (since 2026-12-06), grouped by Discipline, then type
(`powers`, `rituals`, `ceremonies`, `formulae`), then level. It was scraped from one source, the Paradox VTM wiki,
on 2026-12-03, replacing the three fan projects used before, and carries every column the wiki publishes. The move
from this file's tables to YAML was checked cell by cell: nothing was lost.

## Rules for this list (owner's decisions)

- **One source.** Every entry was read out of the tables on [vtm.paradoxwikis.com](https://vtm.paradoxwikis.com/Disciplines)
  (the 11 Discipline pages plus Blood Sorcery Rituals, Oblivion Ceremonies and Thin-blood Alchemy), cell by cell, on
  2026-12-03. The wiki never labels an edition; its Source column names the book, and that is what `source` holds.
- **Licence.** The wiki's text is [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The app may show
  the `effect` and `notes` wording as written (owner, 2026-12-06), credited to the wiki; the data folder keeps that
  licence and credit (`data/powers/README.md`). Why that is fine, and what to change if Paradox ever objects:
  `docs/DARK-PACK-LEGAL-NOTES.md`, "Power list".
- **Books only, never pages** (owner, 2026-12-03). Where the wiki lists several books for one entry, all are kept.
- **Approved books:** Corebook, Players Guide, Blood Sigils, Cults of the Blood Gods, Sabbat: The Black Hand, Book of
  Nod Apocrypha / The Book of Nod, Camarilla, Anarch. An entry is approved if **any** of its books is on that list,
  so a power first printed in Chicago by Night, the Companion or Fall of London stays in when the Players Guide or
  another approved book also prints it.
- **Everything else** is marked `approved_book: false` and is not offered yet: Companion, Winter's Teeth, Gehenna War,
  Fall of London, Courts of the Damned, Tattered Façade, Blood Stained Love, Live from the Succubus Club, Forbidden
  Religions, Second Inquisition, Chicago Folios, Chicago by Night on its own, Let the Streets Run Red, In Memoriam,
  Trails of Ash and Bone.
- **Fields** (a field is left out when the wiki left the cell blank or wrote None / N/A / No):
  - `name`, `level` (1 to 5), `effect`, `notes` (the wiki's Additional Notes), `source` (a list of books).
  - `cost` is the activation cost (Rouse Checks and the like), not experience.
  - `amalgam` is the second Discipline and dots a power needs. `prerequisite` is another power or trait needed first
    (for ceremonies, the Oblivion power the ceremony needs). `origin` is the clan, faction, cult or city a rite or
    formula comes from. `resonance` is the blood Resonance an Alchemy formula distils from.
  - `dice_pool` also carries the wiki's "Ritual Roll" for rituals and ceremonies; `opposing_pool` is what the target
    rolls to resist. `duration` as the wiki gives it.
  - `errata: true` where the wiki tags the entry (or one of its cells) with its Errata marker.
  - `owner_checked: true` carries over the owner's confirmations from the 2026-12-02/03 version of this file.
- **Dots** are written as numbers: the wiki's "Auspex ●●" is "Auspex 2".
- **Amalgams appear once**, under the Discipline that grants them. The wiki also repeats them in an "Other Amalgams"
  table on each contributing Discipline's page; those duplicates are not copied. Checked on 2026-12-03: every name in
  them also appears in some level table, except three naming variants (see below).
- **Rites and formulae.** Rituals and ceremonies carry a level (1 to 5), no higher than the character's dots in that
  Discipline; extra rites and formulae cost level × 3 experience, and a new dot of Thin-blood Alchemy costs new level
  × 5 for a thin-blood (`src/lib/rules/xp.ts`). In a character file they are `rituals:` / `ceremonies:` /
  `formulae:` (`docs/CHARACTER-FORMAT.md`).

## Totals

| Discipline | Powers | Rituals | Ceremonies | Formulae | Approved books | Other sources | All |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Animalism | 15 |  |  |  | 15 | 6 | 21 |
| Auspex | 14 |  |  |  | 14 | 5 | 19 |
| Blood Sorcery | 14 | 69 |  |  | 83 | 44 | 127 |
| Celerity | 13 |  |  |  | 13 | 3 | 16 |
| Dominate | 14 |  |  |  | 14 | 3 | 17 |
| Fortitude | 14 |  |  |  | 14 | 6 | 20 |
| Obfuscate | 14 |  |  |  | 14 | 8 | 22 |
| Oblivion | 21 |  | 18 |  | 39 | 13 | 52 |
| Potence | 13 |  |  |  | 13 | 2 | 15 |
| Presence | 14 |  |  |  | 14 | 7 | 21 |
| Protean | 14 |  |  |  | 14 | 8 | 22 |
| Thin-blood Alchemy |  |  |  | 46 | 46 | 14 | 60 |
| **All** | 160 | 69 | 18 | 46 | **293** | **119** | **412** |

Owner-checked rows carried over: 97 of 98. Errata-tagged rows: 31.

## Notes on this scrape

- **New columns.** Prerequisite, Duration, Opposing pool, Resonance and Additional Notes were missing from the
  2026-12-02 version of this file; they are part of the wiki's tables and are now carried over in full.
- **Levels settled by the wiki.** Slavish Devotion is level 1 (amalgam Fortitude 1, not Presence); Implant Suggestion
  is level 4 (amalgam Presence 1); Profane Hieros Gamos is level 3, not level 1.
- **Wiki typos corrected** (2026-12-06), so the names are right when the app uses them: *Reveal the Invisible
  Leash* (wiki: "Reaveal"), *Predator's Lure* (wiki: "Preadator's"), *Soul of the Homunculus* and its effect (wiki:
  "Hemonculus"), the *Enhance Dyscrasia* origin "Penny Dining Club" (wiki: "Dinning"), and "within 10 feet" in
  Predator's Lure's duration. Search the wiki with its own spelling.
- **Names aligned for the app (2026-12-07).** The app matches names exactly, so the list now agrees with itself: the
  power the wiki calls *Oblivion Sight* is *Oblivion's Sight* (the owner's spelling, as the ceremony prerequisites have
  it), and ceremony prerequisites that said "Where the Shroud Thins" say *Where the Veil Thins*. A test
  (`tests/unit/powers/list.test.ts`) fails if a prerequisite names anything not in the list.
- **Naming variants.** *Chimerstry* (the Ravnos Discipline) is misspelled *Chimestry*
  on the wiki's Presence page; *Eyes of Beasts* in the Animalism amalgam table looks like the pre-errata name of Auspex's
  *Vermin Vision* (both are Animalism 2, Fall of London); *The Heart of Darkness* is listed as *Heart of Darkness* on
  the Fortitude page.
- **In the old file, not on the wiki under that name:** *Obeah* (owner-confirmed before; the wiki has Panacea at
  Auspex 2 with the same amalgam), *Creatio Ignis* (the wiki has Antebrachia Ignium at ritual level 5) and *Dampen the
  Fear* (the wiki has Douse the Fear at ritual level 1). Confirm whether these are renames before relying on the old
  names.
- **Costs, pools and durations are the wiki's, unverified against the books.** Treat any value a rule in the app
  depends on as a lead to confirm. One to watch: Transferring the Soul now reads "another Kindred who knows Oblivion 5".

## How to update the list

- Edit `data/powers/powers.yaml` by hand; keep entries in level order inside each type and leave out empty fields.
- **Approve a book:** add it to the list above and remove `approved_book: false` from its entries.
- **Check an entry** against your book: correct what differs and add `owner_checked: true`.
- Keep the totals above in step. `tests/unit/powers/powers-data.test.ts` checks that the file reads, that every entry
  has a name, a level from 1 to 5 and at least one book, and that no field is misspelled.
