# Powers page, stage 1: show Disciplines; dots while unlocked (design, 2026-12-01)

## Why

The Powers page is the character sheet for a vampire's Disciplines and blood magic. Any character (Dracula
included) can hold any number of Disciplines and rituals. The page should show them clearly, say which
Disciplines come naturally to the character's clan, and softly remind (never refuse) when one does not. Editing
everything is the end goal; this stage ships the display and the one edit the editor can already do safely.

## Stages (agreed)

1. **This design.** Show Disciplines, powers by level, blood magic, the clan card and soft notes; while unlocked,
   tap the pips to change a Discipline's dots.
2. Later: add, change and remove powers, rituals, ceremonies and formulae.
3. Later: add and remove whole Disciplines.

Stages 2 and 3 use approach A (the current splice editor, extended), with a **check-after-write guard**: after every
structural edit the new text is re-read and compared with the intended result; on any difference nothing is saved
and `editError` explains. Unusual YAML shapes are refused with "edit this in a text editor". Approaches B (rewrite
the `disciplines:` section) and C (re-save through the YAML library) were dropped: both lose the writer's comments
or layout. A per-Discipline "edit as text" box stays a possible later extra for files the guided editing refuses.

## Goals (stage 1)

- **Clan card** at the top of Powers, in own words:
  - A known clan: "In clan: Auspex · Blood Sorcery · Dominate. Any other Discipline is allowed: it costs more
    experience (new level × 7 instead of × 5) and usually needs a teacher."
  - Caitiff: "Caitiff have no in-clan Disciplines. Any can be learned, at new level × 6 experience."
  - Thin-blood: "Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your
    Storyteller."
  - A clan the app doesn't know: "Your clan isn't one the app knows, so it can't say which Disciplines are in clan."
- **Discipline cards** (kept as cards, one per Discipline, file order):
  - name, dots as pips, and an "In clan" or "Out of clan" tag (none for Caitiff or an unknown clan).
  - powers grouped by level, 1 up to the dots; a power without a level goes in a "Level not given" group.
  - open slots: when there are fewer powers than dots, "N dots without a power named" (shown, not nagged).
  - pool, Rouse cost, requirement and note as today.
  - blood magic under its own Discipline, as today: Rituals (Blood Sorcery), Ceremonies (Oblivion), Formulae and
    Method (Thin-blood Alchemy). A list under another Discipline still shows where it was written (the existing
    "misplaced" note stays).
- **Soft reminder while unlocked**: an out-of-clan Discipline card adds "Not one of Tremere's Disciplines:
  allowed, but it costs more experience and usually needs a teacher." (Thin-blood wording for thin-bloods.) Locked,
  only the tag shows.
- **Dots while unlocked**: tapping the pips sets the Discipline's dots, 0 to 5, like attributes on Core. A build
  value: ignored while locked (the store's `build()`), recorded as a tap so `undo` takes it back ("Auspex 3").
  Written through a new `setDisciplineDots(text, key, dots)` in `src/lib/sheet/edit.ts` that handles the short form
  (`auspex: 2`) and the long form (`dots:` under the Discipline, added if missing); any other shape is refused with
  `editError`, and the result is re-read to check only that value changed.
- Blood Potency card and file notes stay.

## Non-goals (stage 1)

Adding or removing Disciplines, powers or blood magic; ritual levels in the file format (stage 2 decides); any
experience spending or cost tracking; character creation; refusing anything because of clan.

## Constraints

Own-words text only (Dark Pack). Never rewrite the file wholesale. React Compiler rules. Test first; `npm run check`
and `npm run test:e2e` green. No format change, so the Python reader is untouched.

## Left to the builder

Exact styling of the level groups within the Neon Nocturne look; whether the clan card sits beside or above Blood
Potency on wide screens (phones: above).

## Changed after review (2026-12-01)

The owner asked to drop the In clan / Out of clan badges, to shorten the unlocked note to "Not one of Toreador's
Disciplines" ("Not one of the thin-bloods' Disciplines" for thin-bloods), and to leave experience costs off the page:
costs matter only when Disciplines are chosen from blank (character creation). The clan card now reads "In clan:
… Any other Discipline is allowed." / "Caitiff have no in-clan Disciplines. Any can be learned."
