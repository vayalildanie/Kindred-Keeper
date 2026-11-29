# Brief: KindredKeeper design mock-ups (e1 to e5)

KindredKeeper is a fan-made Vampire: The Masquerade 5th Edition character tracker (a PWA).
The owner wants **five visually distinct designs** to choose from. Each designer builds
**one** design. All five share the same engine, so they behave identically and differ only
in look and layout. These are throwaway mock-ups for choosing a direction, not product code.

## What you build

One file: `docs/mockups/src/<your-file>.html`, then run `node build.mjs <your-file>.html`
from `docs/mockups/`. The build inlines `src/engine.js` at the `/*__ENGINE__*/` marker and
writes a self-contained `docs/mockups/<your-file>.html`. Put the marker inside its own
`<script>` tag **before** your own script:

```html
<script>/*__ENGINE__*/</script>
<script> /* your rendering code, uses window.KK */ </script>
```

Read `src/engine.js` first: it is the full API (character data, trackers, dice, command
line, clan colours). Do not edit engine.js; if something is missing, work around it in your
own script and say so in your report. Do not touch other designers' files.

## Hard requirements (all designs)

1. **Gothic glow, always.** Glowing clan-coloured accents (use `--glow`, `--glow-lg`,
   `--glow-text`, `--accent`, `--text`, `--pip`, `--pip-border`, `--accent-soft`, `--on-accent`
   which the engine sets for the clan). There is no Noir/plain mode. Dark background.
2. **Command line for rolls is central and loved.** A text input bound with
   `KK.bindInput(input, onEntry)`. Show each result from `KK.log`: the dice faces with
   **normal dice and Hunger dice visibly different**, successes, and the outcome
   (`entry.result`: critical, messy, success, win, fail, total-fail, bestial, each styled so a
   messy critical and a bestial failure stand out). Show a short history of recent entries.
   Show a hint such as `try: dex + stealth diff 3 · rouse · help` and, on desktop, that `/`
   focuses it. On phones, typing is slow: add one-tap chips from `KK.quickPools` plus Rouse
   that fill or run the command.
3. **Responsive with a real switch.** Desktop (≥ 900px wide) and phone (< 760px) get
   **genuinely different layouts**, not just stacked columns: for example sidebar vs bottom
   tab bar, multi-column vs single column, docked log vs drawer. Handle 760–900px sensibly.
   No horizontal scrolling at 360px. Touch targets ≥ 40px on phone.
4. **Five pages**, switched in place with no reload: Core, Powers, Story, Advance, More.
   Scope decided by the owner:
   - **Core (editable in the app):** Hunger (0–5, tap to set), Health and Willpower boxes
     (tap a box cycles empty → superficial → aggravated via `KK.cycleBox`; − / + on max via
     `KK.setMax`, show "formula says N" from `KK.formulaMax` when max differs), Humanity rating
     and stains (`KK.setHumanity`, `KK.setStains`; stains fill from the right end of the 10
     boxes), attributes (9) and skills (27, grouped physical/social/mental) with dots you can
     tap to change (`KK.setTrait`), plus the command line.
   - **Powers (read-only, "from your file"):** disciplines with dots and powers; an
     "out of clan" badge on `outOfClan`; Blood Potency and its effects list.
   - **Story (read-only, "from your file"):** concept, ambition, desire, sire; convictions with
     touchstones (or "no touchstone yet"); merits, backgrounds (note `from: predator`), flaws,
     with the budget counts; the `extras` sections shown as written.
   - **Advance:** experience earned (− / + via `KK.setXpEarned`), spent, left. A "Raise a stat"
     list from `character.raises` marked as **coming later** (greyed or tagged), with the out of
     clan badge where set.
   - **More:** character list (current + `otherCharacters`), Import .yaml / Export .yaml buttons
     (non-functional), a note that re-importing a file with the same id replaces the character,
     and the Dark Pack notice (`KK.NOTICE`) plus a "Dark Pack logo" placeholder box.
   - Read-only sections carry a small, consistent marker such as "From your file". Somewhere on
     Powers/Story a one-line hint: to change these, export, edit in a text editor, import.
5. **Very snappy and fast.** No images, no web fonts (system font stacks only; serif options:
   `"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`; mono:
   `ui-monospace, "Cascadia Mono", Consolas, monospace`), no external requests, no frameworks.
   No `filter: blur`, no `backdrop-filter`, no animated shadows, no large animated areas.
   Transitions ≤ 150ms and only on `opacity`/`transform`/colour. Static glow via box-shadow /
   text-shadow with small radii is fine. Re-render with plain `innerHTML` or targeted updates
   through `KK.subscribe`. Keep the built file under ~60 KB.
6. **Mock-up control strip** at the very top (outside the app frame): `KK.mountControls(el)`
   gives a clan colour picker. Add a one-line design name and tagline there.
7. Accessible basics: real `<button>`s, `aria-label`s on box/dot buttons, visible focus ring
   (clan-coloured), `aria-current` on the active page tab, sufficient contrast on text.
8. Use clean own-words labels; no rulebook text.

## Do not

- Use the Browser pane, preview tools or start any server. The coordinator checks the
  rendered result. Verify with `node build.mjs <file>` (must succeed) and, for your script,
  `node --check` on an extracted copy if useful.
- Edit `engine.js`, `build.mjs`, or any file other than your own `src/<file>.html` (and the
  built output the build writes).

## Report back (short)

The file names, a 3–5 sentence description of the design idea and how desktop and phone
differ, the built size, and anything in the engine you had to work around.
