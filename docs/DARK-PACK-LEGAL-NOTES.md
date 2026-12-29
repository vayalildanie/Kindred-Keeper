# Dark Pack: what KindredKeeper may include

Source: the Dark Pack Agreement at `paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement`, read in full on 2026-11-24 and again on 2026-12-22 (no change on any point below; the page carries no date or version), plus Paradox's Free Content page and its "Assets Update" news post. This is a plain-language reading by a developer's assistant, **not legal advice**. Paradox can change the terms with 30 days' notice and can terminate the licence at any time, so re-read the page before each release.

## Summary

The Dark Pack lets fans use World of Darkness material without asking permission, provided the use is non-commercial, and it lists **"online character generators (including downloadable and mobile apps)"** as a permitted kind of content, with one explicit condition: such apps **must be free and cannot contain in-app purchases or other monetised transactions**. A character creator and keeper for Vampire: The Masquerade (and, under the same licence, other World of Darkness games) therefore fits, as long as it is free to everyone, sells nothing, and shows ads or paywalls to nobody. Voluntary donations for your time and materials (Patreon, Ko-fi and similar) are allowed. In return you must put the **Dark Pack logo** somewhere on the material, include the exact notice "Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit worldofdarkness.com.", state that the material is **not official** World of Darkness content, and never remove or alter Paradox's own notices. Paradox owns the copyright in the books, the clans and other factions, named characters and artwork, and owns trademarks in the game and faction names and logos, so clan names, clan symbols and Paradox art are usable only under this licence, which is **personal, non-sublicensable, royalty-free and revocable**. Use of the books is limited to a "reasonable extent" that Paradox alone decides, and copying or publishing any book in full is never reasonable. Practically, the app can hold rules **data** (clan, discipline, merit, flaw and skill names, dot ratings, ids, point costs, formulas such as Health = Stamina + 3) and users' own character text, but should **not reproduce rulebook prose** such as power descriptions, flavour text or tables copied from the books (the power list's short descriptions come from the CC BY-SA Paradox VTM wiki instead, credited; see "Power list"); name the book instead (this project names the book only, never pages), or let users type their own notes. Anything the agreement does not list (for example selling a premium tier, a paid hosted service, merchandise, or publishing books outside Storytellers Vault) is not covered, and Paradox asks you to contact them first.

## Which licence covers what

No single licence can cover the whole site, because not all of it is ours to license.

| Part | Licence | What others may do with it |
| --- | --- | --- |
| Original code and docs | MIT (`LICENSE`) | Anything, including selling it, if they keep the copyright line |
| Paradox's art, logo and game names (`public/clan-art/`, `public/dice-art/`, `public/discipline-art/`, `public/dark-pack/`) | Dark Pack Agreement | Nothing through us. Each person needs their own acceptance of the Dark Pack, for non-commercial use |
| The power list (`data/powers/` and its generated copy, `src/lib/powers/data.ts`) | CC BY-SA 3.0 | Reuse and adapt it with credit, under the same licence |
| The app icon | "Personal Use", as SeekPNG marks the image; see "App icon" below | Nothing through us. The artist is unknown, and it is probably a *Supernatural* design |

- **MIT lets others sell the code.** It does not let them sell the Paradox material, because we can't pass that on.
- **Alternative, if the owner would rather nobody sold the code:** a non-commercial licence such as PolyForm
  Noncommercial. The project would then no longer count as open source, and copies already taken under MIT stay MIT.
- **Recommendation:** keep MIT, with the table above spelled out in the README, as it is now.

## What the agreement does not mention

Read again for these on 2026-12-22. It says to contact Paradox (social media or the Creators Discord linked on the
page) about anything it doesn't list.

- **Domain names.** Fan websites are allowed, and nothing forbids a custom domain. Keep Paradox's trademarks
  ("Vampire", "Masquerade", "World of Darkness", clan names) out of the name, so it can't look official.
  `kindred-keeper.dev` has none of them. "Kindred" is an ordinary English word, though Vampire uses it too. A domain
  you pay for doesn't make the site commercial; charging visitors would.
- **Public code repositories.** See "Still open" below.
- **AI-made content.** Not mentioned either way.

Draft message for the owner to send (nobody has sent it):

> Hi! I make KindredKeeper, a free, non-commercial character keeper for Vampire: The Masquerade 5th Edition, under the
> Dark Pack. It shows the Dark Pack logo and notice. Two things the agreement doesn't mention: (1) the source code is
> public on GitHub, and the repository includes symbols traced from your free asset pack, kept in separate folders
> marked as yours and not open source. Is that all right, or should the art stay out of the repository? (2) I'd like to
> move the site to its own domain, kindred-keeper.dev. Is that name fine with you? Thank you!

## App icon

The source is `assets/logo/kindred-mark.png`; `scripts/icon-render.mjs` draws every icon from it (tab, installed app).

**Source:** "Mark Of Cain Vinyl Decal - Supernatural Tattoo Cain Mark" on SeekPNG, downloaded by the owner:
<https://www.seekpng.com/ipng/u2q8t4q8r5e6a9q8_mark-of-cain-vinyl-decal-supernatural-tattoo-cain/> (read 2026-12-22).

What SeekPNG says:

- **That page:** the licence is "Personal Use", with no explanation. It also calls the image free to download and share,
  invites people to embed it in a website or blog, and asks them to credit the source.
- **About page (`/iabout/`):** images are for personal and non-commercial projects, and some were collected from around
  the internet.
- **Terms (`/iterm/`):** "All Images are Copyright to Their Respective Owners!"
- **DMCA page (`/idmca/`):** uploads are only *believed* to be public domain or fair use.
- No artist or uploader is named, and no page promises that the uploader owned the image.

What that means:

- **It is not public domain,** and it can't go under MIT, which would allow commercial use.
- **"Personal Use" is a weak fit for an app icon.** The app is free, but it is published for other people, and the mark
  is redrawn as the app's own logo. The page invites embedding; it doesn't mention either of those.
- **The design probably isn't SeekPNG's to license.** The title names the TV series *Supernatural*, so the design may
  belong to the show's owners or to whoever made the decal. The Dark Pack doesn't help: it covers only Paradox's material.

**Safest fix:** replace it with an original mark that isn't based on this image or the show's design, before promoting
the site. Put the new drawing at `assets/logo/kindred-mark.png` and run `npm run icons`.

## Checklist for this project

| Item | Allowed? | Notes |
| --- | --- | --- |
| Free character creator and keeper, web, PWA or downloadable | Yes | Named in the agreement. Must stay free. |
| Hosting on GitHub Pages and Cloudflare, free | Yes | Non-commercial. |
| Own domain (`kindred-keeper.dev`) | As far as we can tell | Not mentioned in the agreement. The site must stay free. |
| Donation link (Ko-fi, Patreon) | Yes | For time and materials only. Do not gate features behind it. |
| In-app purchases, ads, paid tier, paid hosting | No | Needs a separate licence. |
| Clan, discipline and merit names; dot ratings; ids | Yes | Names are trademarks used under the licence. Keep the notice visible. |
| Pasted rulebook text (powers, flavour, tables) | No | "Reasonable extent" is Paradox's call; avoid verbatim text. |
| Official dice faces, clan symbols, logos from Paradox's free asset archive | Yes, under the licence | Check the licence file in the download. Keep them out of the MIT-licensed code (below). |
| Art or symbols lifted from the rulebooks, wikis or other apps | No | Unlicensed. |
| Openly licensed wiki text (the Paradox VTM wiki, CC BY-SA 3.0) | Yes, with credit | Credit, list changes, keep it CC BY-SA in its own folder (`data/powers/`); see "Power list". |
| Using cdarkmoon's sanguinesheet.app assets, CSS or icons | No | Not Paradox's to grant. Never copy them. |
| Paradox-owned art and text under an MIT licence | No | MIT would sublicense it. |
| Discord bot features | Only with no verbatim book text and cited sources | Explicit in the agreement. |

## Open-source and publishing implications
- The licence is **personal and non-sublicensable**. Publishing Paradox art in a public MIT repository lets anyone copy it, which looks like sublicensing. Safest layout: MIT applies to the original code and original art only; Paradox-owned art sits in a clearly separate folder with its own README stating it is not MIT and is used under the Dark Pack.
- **Still open:** the repository has been public since 2026-11-29 with the traced clan, dice and Discipline symbols in it. Asking Paradox whether bundling asset-pack symbols in a public repository is acceptable (or whether the app should load them from a local, user-supplied folder) has not been done. The agreement invites contact for cases it does not list. Until then, each folder of Paradox art carries its own "not MIT" README and the notice.
- Put the logo, exact notice and "not official" statement on the app's About or footer and in the README, since "advertising or promoting" your material also needs them.
- Other World of Darkness games (Werewolf, Hunter) fall under the same agreement.
- Disputes fall under Swedish law, with the Stockholm courts.

## Power list (`data/powers/powers.yaml`; rules in `docs/DISCIPLINE-POWERS-CONTEXT.md`)

The Dark Pack lets a free fan app use Paradox's game material "to a reasonable extent" and never to reproduce a book
or its text. The working line this project uses (a plain reading, **not legal advice**): **rules facts may be
copied; the books' wording may not; openly licensed text may be used on its licence's terms.** A fact is something
you could say in a few words and numbers no matter who wrote it. Wording is how someone explains, describes or
flavours that fact.

| Kind of thing | May the doc, the data and the app use it? | Examples |
| --- | --- | --- |
| Names | **Yes, as printed.** Trademarks used under the licence; the Dark Pack notice must stay visible. | "Cloud Memory", "Ward against Ghouls", "Far Reach" |
| Level, Discipline, amalgam requirement, prerequisite power | **Yes, as printed.** | "Level 3, amalgam Dominate 2, needs Blink" |
| Cost and duration | **Yes**, as short facts. | "1 Rouse Check", "Free", "One scene" |
| Dice pools and difficulties | **Yes**, as formulas. | "Charisma + Presence vs Composure + Wits" |
| Experience costs and how buying works | **Yes.** The cost table is a rule; the app already prices dots and rites (`src/lib/rules/xp.ts`). | "Discipline dot: new level × 5 in clan", "ritual: level × 3" |
| Ritual and ceremony ingredients, casting time | **Yes, as a short list or number**, not a book's sentences. | "needs the victim's blood; 5 minutes" |
| What a power does: the wiki's `effect` and `notes` | **Yes, as written, with credit** (owner, 2026-12-06). See "The wiki's wording" below. | "Create an enhanced animal companion." |
| What a power does: anything we write ourselves | **Only in our own words, and short.** One or two plain sentences, as if telling a friend at the table; never a book's sentences, sentence order or flavour. | "Pick a mortal in sight; they forget the last few minutes." |
| Flavour text, examples, sidebars, quotes, art from the books | **No.** | — |
| Whole pages, whole tables copied as laid out, scans, PDFs | **No.** | — |
| Page numbers | Allowed, but this project doesn't use them (owner's choice). | — |

**The wiki's wording (decided 2026-12-06).** The power list was read from the Paradox VTM wiki
(vtm.paradoxwikis.com, Paradox's own wiki site), whose text is licensed **CC BY-SA 3.0**. That licence lets anyone
copy and adapt the text, commercially or not, as long as they:

1. **Credit it:** name the wiki, link it and name the licence. `data/powers/README.md` and the head of
   `powers.yaml` do; **the app must too** wherever it shows `effect` or `notes` (a line in the More page's credits
   next to the Dark Pack notice, added with the first feature that shows them).
2. **Say what was changed:** listed in `data/powers/README.md` (pages dropped, typos fixed, empty cells left out).
3. **Share alike:** our adapted list stays CC BY-SA. That is why it lives in its own folder, outside the MIT code,
   with its own README. The app *using* the file (showing it in a pop-up) doesn't make the app's code CC BY-SA:
   bundling the file unchanged beside the code is a collection, not an adaptation.

So the app may show each entry's `effect` and `notes` as written, with no paraphrasing. Two cautions:

- **The wiki's licence only covers the wiki editors' own words.** If an editor copied a sentence from a book, the
  wiki can't license it. The lines are short summaries, but if one reads like a book's sentence, rewrite that line in
  your own words.
- **"Reasonable extent" still applies.** A short line per power, beside names and numbers, can't replace the book.
  Don't add long system text from anywhere.

**If Paradox ever objects**, replace two fields: write `effect` and `notes` in your own words (or drop `notes`). The
facts (names, levels, costs, pools, amalgams) stay as they are.

**Never:** DriveThruRPG or Storytellers Vault material (separate licences), text from wikis or sites without an open
licence, or anything from sanguinesheet.app / cdarkmoon.

## Paradox material in this repository (checked 2026-12-22, version 1.10)

Current use is free, personal and non-commercial, which the Dark Pack covers without asking permission. The art
comes from Paradox's own free asset pack (made for Dark Pack projects), not from wikis or other apps. The one open
question is the public repository (see "Still open" above): the Dark Pack licence is personal, so bundling Paradox art where anyone can copy
it is the case worth asking Paradox about. The art is kept apart from the MIT code with its own notice
(`public/clan-art/README.md`, `public/dice-art/README.md`, `public/discipline-art/README.md`,
`public/dark-pack/README.md`, `README.md` "License"). The power list's wiki text (CC BY-SA) is kept apart the same way, in `data/powers/` with its own README.

**If KindredKeeper is ever monetised** (sales, paid tier, ads, in-app purchases, paid hosting), the Dark Pack no
longer applies. Before that, replace or remove:

| What | Where | Why |
| --- | --- | --- |
| Clan symbols and clan lettering (32 SVGs) | `public/clan-art/` | Traced from Paradox's asset pack. Replace with original art, then re-run `scripts/trace-clan-art.mjs` and update `src/lib/clan-logo-metrics.json`. |
| Dice symbols (4 SVGs) | `public/dice-art/` | Traced from Paradox's asset pack (`Vampire Dice Symbols`) by `scripts/trace-dice-art.mjs`. Replace with original art or drop the Dice Symbols setting. |
| Discipline symbols (12 SVGs) | `public/discipline-art/` | Traced from Paradox's asset pack (`Vampire Discipline Symbols`; Thaumaturgy stands for Blood Sorcery) by `scripts/trace-discipline-art.mjs`, white parts only. Replace with original art; the Powers page falls back to a plain diamond for any key without a file. |
| Dark Pack notice and logo | `src/config/site.ts` (`CREDITS.darkPack`), `public/dark-pack/` (official logo), More page, `README.md` | Only valid under the Dark Pack. A commercial product needs a licence from Paradox instead. |
| Clan, discipline, merit, flaw and other game names | `src/lib/sheet/data/rules.json`, `src/lib/sheet/names.ts`, `templates/character.yaml`, `docs/CHARACTER-FORMAT.md` | Paradox trademarks, usable only under a licence. |
| Predator types (18) | `docs/predator-types.yaml`, `src/lib/predators/data.ts` | The names are used under the Dark Pack; the summaries are in our own words. Replace the names. |
| Power list | `data/powers/` | CC BY-SA allows commercial use, but the power and Discipline names in it are Paradox trademarks. Keep the credit and the share-alike licence. |
| "Vampire: The Masquerade" in names and descriptions | `src/app/layout.tsx`, `src/app/manifest.ts`, `README.md` | Trademark. |

Original and safe to keep: the code, the Neon Nocturne look and clan colours (`src/lib/clans.ts`), the YAML format and the own-words
guide text. The app icon is not on this list until its source is confirmed (see "App icon").

**What the app shows today:** the Dark Pack logo and the exact notice plus the "not official" statement
(`CREDITS.darkPack.text` in `src/config/site.ts`) on the More page; the same notice in `README.md`,
`docs/CHARACTER-FORMAT.md` and each Paradox art folder's README. The app is free, with no ads, purchases or donation
gate.
