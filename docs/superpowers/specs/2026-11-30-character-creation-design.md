# Character creation (next after version 1.02): decisions so far

Status: **draft, still being designed** (2026-11-30). Builds on version 1.02. More of the creation step (the
commented template and placeholders) will be added here before it is approved.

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
