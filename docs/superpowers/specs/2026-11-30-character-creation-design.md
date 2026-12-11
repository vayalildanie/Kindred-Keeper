# Character creation and sheet editors: decisions so far

Status: **draft, no release number assigned**. The creation flow and its supporting editors are still being designed.

## Predator type on Story

Move Predator Type out of the Sire card (leave Generation there). Give it its own card after Convictions and before the merits, backgrounds and flaws. While unlocked, the player can select a predator type. This edits only `predator_type:` in the character YAML.

Use `docs/predator-types.yaml` as the reference. When a name matches, show the description and common hunting pools with their uses; where there is no pool, show the hunting note instead. Specialties, Discipline choices and other adjustments are reference information, never applied on selection. Preserve an unlisted type from the character file and show its name without stock details. Thin-bloods retain the existing no-predator-type rule.

## Sample character

`templates/examples/dracula.yaml`: every template field filled in, for comparing with `templates/character.yaml`.
Attributes dealt 4/3/3/3/2/2/2/2/1 and skills in the Balanced spread, at random; disciplines, merits and flaws empty.
It opens with no warnings. A test should keep it opening cleanly.

## Creation guide on Core (decided by the owner)

**When it shows:** only while editing is **unlocked**. Locked hides it.

**Attributes:**
- Appears when the file opened with **no attribute values** (blank or missing, as in the empty template).
- Beside the attributes heading, across from the "9 attributes" line: one at 4, three at 3, four at 2, one at 1,
  each count going down as dots are set ("4 ×1 · 3 ×3 · 2 ×4 · 1 ×1 left").
- **Stays until all nine are placed**, then disappears.

**Skills:**
- Appears when the file has **no skill values** at all.
- Beside the Skills heading, a box like the Story clan chooser offers three spreads:
  - **Jack of all trades:** one at 3, eight at 2, ten at 1;
  - **Balanced:** three at 3, five at 2, seven at 1;
  - **Specialist:** one at 4, three at 3, three at 2, three at 1.
- After a spread is picked, its counts go down as skill dots are set, like the attributes.
- **Stays until every skill in the chosen spread is placed.** The chosen spread is remembered for that character
  (browser storage) until then.

**Rules for both:** a guide only, never a block; values outside the spread are allowed and simply show as extra.

**Needed underneath:** the reader must tell a blank attribute from a 1 (today a blank reads as 1), and a blank skill
from a 0, so the app knows the values were empty.

## Locked taps

Already in the app (found 2026-11-30): tapping a trait **name** on Core adds it to the command line, locked or not
(`dex` then Stealth gives `dex + stealth`; inside brackets it goes before the `)`). While locked the dots don't
change. Still to confirm with the owner: whether a locked tap on the **dots** should also add the trait to the roll.

## Still to design

The commented template with placeholders for every value of a vampire, the `humanity: 5` short form, and how the
guide relates to the template's comments.
