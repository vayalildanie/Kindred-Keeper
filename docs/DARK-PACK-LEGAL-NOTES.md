# Dark Pack: what KindredKeeper may include

Source: the Dark Pack Agreement at `paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement`, read in full on 2026-11-24, plus Paradox's Free Content page and its "Assets Update" news post. This is a plain-language reading by a developer's assistant, **not legal advice**. Paradox can change the terms with 30 days' notice and can terminate the licence at any time, so re-read the page before each release.

## Summary

The Dark Pack lets fans use World of Darkness material without asking permission, provided the use is non-commercial, and it lists **"online character generators (including downloadable and mobile apps)"** as a permitted kind of content, with one explicit condition: such apps **must be free and cannot contain in-app purchases or other monetised transactions**. A character creator and keeper for Vampire: The Masquerade (and, under the same licence, other World of Darkness games) therefore fits, as long as it is free to everyone, sells nothing, and shows ads or paywalls to nobody. Voluntary donations for your time and materials (Patreon, Ko-fi and similar) are allowed. In return you must put the **Dark Pack logo** somewhere on the material, include the exact notice "Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit worldofdarkness.com.", state that the material is **not official** World of Darkness content, and never remove or alter Paradox's own notices. Paradox owns the copyright in the books, the clans and other factions, named characters and artwork, and owns trademarks in the game and faction names and logos, so clan names, clan symbols and Paradox art are usable only under this licence, which is **personal, non-sublicensable, royalty-free and revocable**. Use of the books is limited to a "reasonable extent" that Paradox alone decides, and copying or publishing any book in full is never reasonable. Practically, the app can hold rules **data** (clan, discipline, merit, flaw and skill names, dot ratings, ids, point costs, formulas such as Health = Stamina + 3) and users' own character text, but should **not reproduce rulebook prose** such as power descriptions, flavour text or tables copied from the books; cite the book and page instead, or let users type their own notes. Anything the agreement does not list (for example selling a premium tier, a paid hosted service, merchandise, or publishing books outside Storytellers Vault) is not covered, and Paradox asks you to contact them first.

## Checklist for this project

| Item | Allowed? | Notes |
| --- | --- | --- |
| Free character creator and keeper, web, PWA or downloadable | Yes | Named in the agreement. Must stay free. |
| Hosting on GitHub Pages, free | Yes | Non-commercial. |
| Donation link (Ko-fi, Patreon) | Yes | For time and materials only. Do not gate features behind it. |
| In-app purchases, ads, paid tier, paid hosting | No | Needs a separate licence. |
| Clan, discipline and merit names; dot ratings; ids | Yes | Names are trademarks used under the licence. Keep the notice visible. |
| Pasted rulebook text (powers, flavour, tables) | No | "Reasonable extent" is Paradox's call; avoid verbatim text. |
| Official dice faces, clan symbols, logos from Paradox's free asset archive | Yes, under the licence | Check the licence file in the download. Keep them out of the MIT-licensed code (below). |
| Art or symbols lifted from the rulebooks, wikis or other apps | No | Unlicensed. |
| Using cdarkmoon's sanguinesheet.app assets, CSS or icons | No | Not Paradox's to grant. Never copy them. |
| Paradox-owned art and text under an MIT licence | No | MIT would sublicense it. |
| Discord bot features | Only with no verbatim book text and cited sources | Explicit in the agreement. |

## Open-source and publishing implications
- The licence is **personal and non-sublicensable**. Publishing Paradox art in a public MIT repository lets anyone copy it, which looks like sublicensing. Safest layout: MIT applies to the original code and original art only; Paradox-owned art sits in a clearly separate folder with its own README stating it is not MIT and is used under the Dark Pack.
- Ask Paradox before WP10 (public repo) whether bundling their asset-pack symbols in the repository is acceptable, or whether the app should instead load them from a local, user-supplied folder. The agreement invites contact for cases it does not list.
- Put the logo, exact notice and "not official" statement on the app's About or footer and in the README, since "advertising or promoting" your material also needs them.
- Other World of Darkness games (Werewolf, Hunter) fall under the same agreement.

## Paradox material in this repository (2026-11-29)

Current use is free, personal and non-commercial, which the Dark Pack covers without asking permission. The art
comes from Paradox's own free asset pack (made for Dark Pack projects), not from wikis or other apps. The one open
question is the public repository: the Dark Pack licence is personal, so bundling Paradox art where anyone can copy
it is the case worth asking Paradox about. The art is kept apart from the MIT code with its own notice
(`public/clan-art/README.md`, `README.md` "License").

**If KindredKeeper is ever monetised** (sales, paid tier, ads, in-app purchases, paid hosting), the Dark Pack no
longer applies. Before that, replace or remove:

| What | Where | Why |
| --- | --- | --- |
| Clan symbols and clan lettering (32 SVGs) | `public/clan-art/` | Traced from Paradox's asset pack. Replace with original art, then re-run `scripts/trace-clan-art.mjs` and update `src/lib/clan-logo-metrics.json`. |
| Dice symbols (4 SVGs) | `public/dice-art/` | Traced from Paradox's asset pack (`Vampire Dice Symbols`) by `scripts/trace-dice-art.mjs`. Replace with original art or drop the Dice Symbols setting. |
| Discipline symbols (12 SVGs) | `public/discipline-art/` | Traced from Paradox's asset pack (`Vampire Discipline Symbols`; Thaumaturgy stands for Blood Sorcery) by `scripts/trace-discipline-art.mjs`, white parts only. Replace with original art; the Powers page falls back to a plain diamond for any key without a file. |
| Dark Pack notice and logo | `src/config/site.ts` (`CREDITS.darkPack`), `public/dark-pack/` (official logo), More page, `README.md` | Only valid under the Dark Pack. A commercial product needs a licence from Paradox instead. |
| Clan, discipline, merit, flaw and other game names | `src/lib/sheet/data/rules.json`, `src/lib/sheet/names.ts`, `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Paradox trademarks, usable only under a licence. |
| "Vampire: The Masquerade" in names and descriptions | `src/app/layout.tsx`, `src/app/manifest.ts`, `README.md` | Trademark. |

Original and safe to keep: the code, the Neon Nocturne look and clan colours (`src/lib/clans.ts`), the app icons
(`public/icons/`, a blood drop from Lucide's ISC-licensed `droplet` path), the YAML format and the own-words guide
text.
- Disputes fall under Swedish law, with the Stockholm courts.
