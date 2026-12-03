# Discipline Powers Context Doc

The reference for every Discipline power, Blood Sorcery ritual, Oblivion ceremony and Thin-blood Alchemy formula
KindredKeeper may offer, grouped under the 12 Disciplines. Each entry gives its level, its cost, a short effect in our
own words, the book it comes from, and whether the owner has checked it. Future work on the Powers page (choosing
powers, suggesting powers for open dots, pricing rites) draws on this file. Started 2026-12-02; updated 2026-12-03
with the owner's book checks. Keep it up to date as books are checked or added.

**Contents:** Animalism · Auspex · Blood Sorcery (powers, rituals) · Celerity · Dominate · Fortitude · Obfuscate ·
Oblivion (powers, ceremonies) · Potence · Presence · Protean · Thin-blood Alchemy (formulae) · Left out for now.

## Rules for this list (owner's decisions)

- **Sources:** only official V5 books published by Renegade Game Studios. In use so far: the Corebook, the Players
  Guide, Blood Sigils, Cults of the Blood Gods, Sabbat: The Black Hand and Book of Nod Apocrypha (some Oblivion powers
  first appeared in Chicago by Night). Never DriveThruRPG, Storytellers Vault, homebrew, or one-off adventure modules.
  Fan wikis and fan apps mix sources, so they never settle an entry alone.
- **Left out for now (owner, 2026-12-03):** Tattered Facade, Trails of Ash and Bone, Forbidden Religions and Let the
  Streets Run Red. Their entries, and others the owner ruled out, are listed at the end of this file so they can be
  brought back if that changes.
- **Source means the book only.** No page numbers: the owner finds entries through each book's glossary.
- **Dark Pack:** names, levels, costs and requirements are game facts; every Effect is a short summary in our own
  words. No rulebook text is copied here or into the app.
- **Thin-bloods:** Thin-blood Alchemy is the thin-blood Discipline. Its powers are formulae, each with a level (1 to
  5). Thin-blood merits can open ordinary Discipline powers too, which use the normal lists. Alchemy costs ×5
  experience for a thin-blood (`src/lib/rules/xp.ts`). How many formulae each dot grants is still to be confirmed
  from the Corebook.
- **Rites:** Blood Sorcery rituals and Oblivion ceremonies carry a level (1 to 5), no higher than the character's
  dots in that Discipline; extra rites cost level × 3 experience (`src/lib/rules/xp.ts`). Each ceremony also needs
  the Oblivion power in its "Needs power" column. In the YAML they are `rituals:` / `ceremonies:` with `level:`;
  formulae are `formulae:` under `thin_blood_alchemy` (`docs/CHARACTER-FORMAT.md`).
- **Amalgams:** a power with an amalgam needs the named second Discipline at the given dots. Prerequisite powers
  within the same Discipline are named at the end of the Effect ("Needs Blink").

## Where the data came from

The open web has no complete list with sources for each entry. The White Wolf Fandom wiki refuses automated reading,
and uploads of the books themselves (Scribd, flip-book sites) were not used. Three open-source V5 projects were
compared instead (their data files only):

| Source | What it gives |
| --- | --- |
| [ghoul-bot `disciplines.json`](https://github.com/Ekrizdis367/ghoul-bot/blob/master/disciplines.json) | Corebook powers and rituals, Oblivion; book references, costs and durations |
| [vampire-toolkit](https://github.com/pgarriga/vampire-toolkit) | Corebook and Players Guide powers from the official Spanish PDFs (its README says so); costs and durations. Its English names are its own translations |
| [Progeny](https://github.com/Odin94/Progeny-vtm-v5-character-creator) | Powers, formulae, rituals and ceremonies with Rouse checks, dice pools and one-line summaries; its commits name the book for some batches |

Where names differ, the Corebook or Progeny spelling is used (the toolkit translates back from Spanish: its
"Influence the Herd" is Sway the Flock, "Zigzag" is Weaving, "Urgency" is Rush Job).

**Costs and effects** come from those three projects (ghoul-bot and the toolkit first, Progeny where they say
nothing) and were rewritten here in our own words. They have not been checked against the books, so treat a cost or
effect that a rule in the app depends on as a lead to confirm, not a fact. Costs for formulae are the Rouse Check the
sources give for making them.

## Checked column

- **yes**: the owner confirmed the entry is in an approved book (2026-12-02 and 2026-12-03). Source names the book
  where the owner gave it; "Not named (owner confirmed)" means the owner confirmed it without naming the book.
- **no**: the book comes from the fan sources (ghoul-bot's Corebook references, Progeny's commit notes, or the
  toolkit's Players Guide data). The owner has not checked these yet.

Totals: 320 entries (98 checked, 222 not yet), plus 22 left out. Open level conflicts: Slavish Devotion
(1 or 2) and Implant Suggestion (3 or 4). Oblivion first appeared in Chicago by Night and Cults of the Blood Gods and
is reprinted in the Players Guide.

## How to update this file

- **Add** an entry to its Discipline's table in level order, with its cost, an own-words effect and its book. Set
  Checked to yes only once the owner has confirmed it.
- **Correct** a level, cost, amalgam or effect when the owner reads it in the book, and set Checked to yes.
- **Bring back** a left-out book by moving its rows from "Left out for now" into the tables.
- Keep the counts in the headings and the totals above in step with the tables.

## Animalism

### Powers (19)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Bond Famulus |  | 3 Rouse (one a night, over three nights) | Feed an animal your blood on three nights to make it your loyal companion (famulus); only one at a time. | Corebook | no |
| 1 | Sense the Beast |  | Free | Sense hostility and the Beast in people nearby, and tell vampires and other supernatural creatures apart. | Corebook | no |
| 2 | Animal Messenger | Auspex 1 | 1 Rouse | Send your famulus to find someone and deliver a short spoken message in your voice. | Players Guide | no |
| 2 | Atavism |  | 1 Rouse | Push an animal into a fit of rage or panic so it attacks or flees. | Not named (owner confirmed) | yes |
| 2 | Feral Whispers |  | 1 Rouse per kind of animal (free with your famulus) | Talk with animals and call nearby ones to you. | Corebook | no |
| 2 | Leash the Beast | Fortitude 1 | 1 Rouse | Spend blood to soften a messy critical, a bestial failure or a failed roll to resist frenzy. | Not named (owner confirmed) | yes |
| 3 | Animal Succulence |  | Free | Feeding on animals slakes more Hunger; you can drain your famulus for a boost tied to its nature. | Corebook | no |
| 3 | Augury | Auspex 1 | 1 Rouse | Make a swarm, flock or school arrange itself into the answer to one question about its area. | Not named (owner confirmed) | yes |
| 3 | Awaken the Parasite |  | 1 Rouse | Make vermin erupt inside a nearby body, hampering speech and focus and endangering a mortal's life. | Not named (owner confirmed) | yes |
| 3 | Messenger's Command | Dominate 1 | Free | Use Compel or Mesmerize through a message your famulus delivers. Needs Animal Messenger. | Players Guide | no |
| 3 | Plague of Beasts |  | 1 Rouse | Mark a target so local animals harass them and help you track them, for a night. | Players Guide | no |
| 3 | Quell the Beast |  | 1 Rouse | Put a target's Beast to sleep: mortals turn listless; vampires lose Blood Surge and messy criticals, and a critical ends frenzy. | Corebook | no |
| 3 | Scent of Prey |  | 1 Rouse | Track down mortals who witnessed a breach of the Masquerade. | Not named (owner confirmed) | yes |
| 3 | Unliving Hive | Obfuscate 2 | Free | Your Animalism works on insect swarms, which count as one creature and can be your famulus. | Corebook | no |
| 4 | Subsume the Spirit |  | 1 Rouse (free with your famulus) | Move your mind into an animal and control it, using its senses, while your body lies still. | Corebook | no |
| 4 | Sway the Flock |  | 1 or more Rouse | Shift the mood of every animal across a wide area, from calm to aggressive, for a night. | Players Guide | no |
| 5 | Animal Dominion |  | 2 Rouse | Command whole flocks and packs as if they were part of your body. | Corebook | no |
| 5 | Coax the Bestial Temper |  | 1 Rouse | Humming or growling, raise or lower the difficulty of resisting frenzy for vampires who hear you. | Players Guide | no |
| 5 | Drawing Out the Beast |  | 1 Rouse | When you would frenzy from fear or fury, push the frenzy into someone nearby instead. | Corebook | no |


## Auspex

### Powers (17)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Heightened Senses |  | Free | Add Auspex to Perception rolls; sudden glare or noise can overwhelm you. | Corebook | no |
| 1 | Sense the Unseen |  | Free | Notice hidden presences: Obfuscate users, ghosts, active magic. | Corebook | no |
| 2 | Obeah | Fortitude 1 | 1 Rouse | Soothe a person's mental and emotional turmoil. | Not named (owner confirmed) | yes |
| 2 | Panacea | Fortitude 1 | 1 Rouse | Heal another person's Willpower damage and calm a mortal's distress. | Players Guide | no |
| 2 | Premonition |  | Free, or 1 Rouse to seek a vision on purpose | Get flashes of insight and warnings about what is coming. | Corebook | no |
| 2 | Reveal Temperament |  | 1 Rouse | Sense a target's Resonance and any Dyscrasia, or what a vampire last fed on. | Players Guide | no |
| 2 | Unerring Pursuit | Dominate 1 | 1 Rouse | Link yourself to a target so you can follow and spy on them from afar. | Sabbat: The Black Hand | yes |
| 3 | Fatal Flaw | Oblivion 1 | 1 Rouse | Study a target to find their weak point, in their body, their armour or their mind. | Players Guide | no |
| 3 | Haruspex | Oblivion 1 | 1 Rouse | Read a fresh death to prepare a powerful re-roll for a later dice pool. | Not named (owner confirmed) | yes |
| 3 | Scry the Soul |  | 1 Rouse | See a person's aura to learn their mood, Resonance and supernatural nature. | Corebook | no |
| 3 | Share the Senses |  | 1 Rouse | See, hear and feel through another person; needs sight of them, or your blood in them for distance. | Corebook | no |
| 4 | Heart Laid Bare |  | 1 Rouse | Through conversation, learn a target's strongest hidden fear or desire. | Not named (owner confirmed) | yes |
| 4 | Spirit's Touch |  | 1 Rouse | Touch an object or place to sense the emotions left by those who handled or visited it. | Corebook | no |
| 5 | Clairvoyance |  | 1 Rouse | Fall into a trance and gather what is happening across a city-block-sized area. | Corebook | no |
| 5 | Possession | Dominate 3 | 2 Rouse | Take over a mortal's body completely; yours lies still meanwhile. | Corebook | no |
| 5 | Telepathy |  | 1 Rouse (plus 1 Willpower against an unwilling vampire) | Read minds and send your own thoughts. | Corebook | no |
| 5 | Unburdening the Bestial Soul | Dominate 3 | 2 Rouse | Lift Stains from another vampire or shield them from new ones, at a price. Needs Panacea. | Players Guide | no |


## Blood Sorcery

### Powers (17)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | A Taste for Blood |  | Free | Taste a drop of blood to learn its Resonance, what kind of creature it came from and roughly how potent it is. | Corebook | no |
| 1 | Corrosive Vitae |  | 1 or more Rouse | Make your blood eat through dead matter such as wood, cloth, metal or locks. | Corebook | no |
| 1 | Koldunic Sorcery |  | 1 Rouse | Bind yourself to one element; at the cost of harm, extend your senses through it. Opens the Koldunic rituals. | Blood Sigils | yes |
| 1 | Shape of the Sanguine Sacrament |  | 1 Rouse | Shape blood into simple messages, images or shapes. | Book of Nod Apocrypha | yes |
| 2 | Extinguish Vitae |  | 1 Rouse | Raise another vampire's Hunger from a distance. | Corebook | no |
| 2 | Scour Secrets |  | 1 Rouse | Search a mass of documents in minutes for information on one subject. | Players Guide | no |
| 3 | Blood of Potency |  | 1 Rouse | Raise your Blood Potency for a scene or a night. | Corebook | no |
| 3 | Ripples of the Heart |  | 1 Rouse | Change the Resonance of blood, or plant a compulsion in it for the next vampire who drinks. | Not named (owner confirmed) | yes |
| 3 | Scorpion's Touch |  | 1 or more Rouse | Turn your blood into a poison that harms and paralyses, on a weapon or spat at a target. | Corebook | no |
| 3 | Transitive Bond |  | 1 Rouse | Your blood keeps its Blood Bond power even when stored in an object or carried by a ghoul. | Sabbat: The Black Hand | yes |
| 4 | Blood Aegis |  | 1 or more Rouse | Form your blood into a floating shield that soaks ranged damage. | Players Guide | no |
| 4 | Fulminating Vitae |  | 2 Rouse | Charge a vial of your blood so it bursts into cutting shrapnel when broken. | Not named (owner confirmed) | yes |
| 4 | Marionette |  | 1 Rouse | Puppet spilled blood, or the blood in a living victim, into violent movement. | Not named (owner confirmed) | yes |
| 4 | Theft of Vitae |  | 1 Rouse | Open a mortal's artery at a distance and draw the blood through the air into your mouth. | Corebook | no |
| 5 | Baal's Caress |  | 1 or more Rouse | Turn your blood into a deadly poison that deals aggravated damage to mortals and vampires alike. | Corebook | no |
| 5 | Cauldron of Blood |  | 1 Rouse and 1 or more Stains | Boil a touched victim's blood, dealing aggravated damage; mortals usually die. | Corebook | no |
| 5 | Reclamation of Vitae |  | Free | Draw your blood back out of your ghouls at any distance, easing your Hunger and hurting them. | Sabbat: The Black Hand | yes |

### Rituals (68)

| Level | Ritual | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- |
| 1 | Astromancy | 1 Rouse | Read a target's talents, Ambition and hidden motives from a trace of them and the night sky. | Blood Sigils | yes |
| 1 | Beelzebeatit | 1 Rouse | Make a small area repel animals, vermin, plants and other simple life. | Sabbat: The Black Hand | yes |
| 1 | Bind the Accusing Tongue | 1 Rouse | Stop a target from saying or passing on anything that would harm or accuse you. | Blood Sigils | yes |
| 1 | Blood Walk | 1 Rouse | Taste a subject's blood to learn their name, Generation and sire; a critical also shows their Blood Bonds. | Corebook | no |
| 1 | Clinging of the Insect | 1 Rouse | Crawl along walls and ceilings like an insect for a while. | Corebook | no |
| 1 | Coax the Garden | 1 Rouse | Wake the plants nearby to hinder and hurt everyone in the area but you. | Players Guide | no |
| 1 | Craft Bloodstone | 1 Rouse | Soak a small magnet in your blood over three nights; afterwards you can sense where it is. | Corebook | no |
| 1 | Dampen the Fear | 1 Rouse | Steady yourself against fire for a while, resisting terror frenzy from flames more easily. | Players Guide | no |
| 1 | Seal the Brand | 1 Rouse | Make a tattoo, scar or brand last on vampire flesh, which would otherwise heal it away. | Players Guide | no |
| 1 | Wake with Evening's Freshness | 1 Rouse | If danger comes during the day, wake fully and ignore daytime penalties for a scene. | Corebook | no |
| 1 | Ward Against Ghouls | 1 Rouse | Ward a small object so ghouls who touch it are hurt and pull away. | Corebook | no |
| 2 | As Fog on Water | 1 Rouse | Walk silently across water for the rest of the night. | Players Guide | no |
| 2 | Calix Secretus | 1 Rouse | Store your blood in a small object and release it later with a command word. | Players Guide | no |
| 2 | Communicate with Kindred Sire | 1 Rouse | Talk mind to mind with your sire, wherever they are, for a short time. | Corebook | no |
| 2 | Craftmaster | 1 Rouse | Drink a gifted person's blood to borrow one of their craft or scholarly skills for a while. | Blood Sigils | yes |
| 2 | Depths of Nightmare | 1 Rouse | Give a target repeating nightmares that damage their Willpower and stop it healing normally. | Blood Sigils | yes |
| 2 | Elemental Grasp | 1 Rouse | Make your Koldunic element hold and batter a target until your focus breaks. Needs Koldunic Sorcery. | Blood Sigils | yes |
| 2 | Eyes of Babel | 1 Rouse | Speak and understand a language for a while, taken from someone who knows it. | Corebook | no |
| 2 | Illuminate the Trail of Prey | 1 Rouse | Make a target's trail glow so that only you can see and follow it. | Corebook | no |
| 2 | Le Sang de l'Amour | 1 Rouse | Make a pair of blood vials that let two lovers sense roughly where the other is. | Blood Sigils | yes |
| 2 | Silentia Mortis | 1 Rouse | Make a charm that wraps whoever carries it in magical silence for a while. | Blood Sigils | yes |
| 2 | Soporific Touch | 1 Rouse | Turn your blood into a drug on your skin that weakens a target's will to resist you. | Players Guide | no |
| 2 | Tiamat Glistens | 1 Rouse | Attune a place of power so your rituals there can draw on its strength. | Blood Sigils | yes |
| 2 | Truth of Blood | 1 Rouse | Learn whether what someone tells you is true. | Corebook | no |
| 2 | Viscera Garden | 1 Rouse | Grow blood-fed plants that vampires can eat and that make mortals easier to influence. | Blood Sigils | yes |
| 2 | Ward Against Spirits | 1 Rouse | Ward a small object so spirits and ghosts who touch it are hurt. | Corebook | no |
| 2 | Warding Circle Against Ghouls | 1 Rouse | Draw a circle that ghouls cannot cross without harm. | Corebook | no |
| 3 | Blood Sigil | 1 Rouse | Hide a message or image for good inside a tattoo on another vampire. | Blood Sigils | yes |
| 3 | Communal Vigor | 1 Rouse | Strengthen a pack's Vaulderie so its members share the priest's Blood Potency for the night. | Sabbat: The Black Hand | yes |
| 3 | Dagon's Call | 1 Rouse | After touching a victim, later fill their lungs with their own blood from afar. | Corebook | no |
| 3 | Deflection of Wooden Doom | 1 Rouse | Make the first stake that would pierce your heart turn aside. | Corebook | no |
| 3 | Elemental Shelter | 1 Rouse | Merge into your Koldunic element for shelter, awareness and protection from most harm. Needs Koldunic Sorcery. | Blood Sigils | yes |
| 3 | Essence of Air | 1 Rouse | Become light as air and drift or fly for a while. | Corebook | no |
| 3 | Fire in the Blood | 1 Rouse | Burn a target's blood from afar, causing pain, superficial damage and physical penalties. | Players Guide | no |
| 3 | Firewalker | 1 Rouse | Protect yourself so fire harms you less for a while. | Corebook | no |
| 3 | Galvanic Ruination | 1 Rouse | Destroy the electrical systems nearby: lights, alarms, cars and cameras. | Sabbat: The Black Hand | yes |
| 3 | Nepenthe | 1 Rouse | Brew a draught that holds back Stains before Remorse, at a risk of dependence and lasting guilt. | Blood Sigils | yes |
| 3 | One With the Blade | 1 Rouse | Bind a melee weapon to you so it does not decay and can be charged for a fight. | Players Guide | no |
| 3 | Seeing with the Sky's Eyes | 1 Rouse | In a trance, ask questions about a target's whereabouts, surroundings and drives. | Blood Sigils | yes |
| 3 | Seeking Tiamat | 1 Rouse | Use a painful divining rod in your vein to find the nearest place of power. | Blood Sigils | yes |
| 3 | Soul of the Hemonculus | 1 Rouse | Grow a small, flawed copy of your mortal self that must obey you. | Blood Sigils | yes |
| 3 | Stone of the True Form | 1 Rouse | Make a throwing stone that briefly strips away illusions, reshaped flesh or shapeshifting. | Blood Sigils | yes |
| 3 | Trespass | 1 Rouse | Blend into one prepared building and slip through any gap that blood could flow through. | Blood Sigils | yes |
| 3 | Viral Haruspex | 1 Rouse | Learn what nearby mortals with a cold have seen or know. | Blood Sigils | yes |
| 3 | Ward Against Lupines | 1 Rouse | Ward a small object so werewolves who touch it are hurt. | Corebook | no |
| 3 | Warding Circle Against Spirits | 1 Rouse | Draw a circle that spirits cannot cross without harm. | Corebook | no |
| 4 | Compel the Inanimate | 1 Rouse | Mark an object with your blood so it carries out one simple command later that night. | Blood Sigils | yes |
| 4 | Defense of the Sacred Haven | 1 Rouse | Seal your haven's windows and openings against sunlight. | Corebook | no |
| 4 | Egregore Consultation | 1 Rouse | Draw on the skills of nearby mortals with the flu to boost your next few uses of one Skill. | Blood Sigils | yes |
| 4 | Eyes of the Nighthawk | 1 Rouse | See and hear through a bird as it flies. | Corebook | no |
| 4 | Feast of Ashes | 1 Rouse | Curse a vampire so they vomit blood for a night and can only ease Hunger with ashes. | Players Guide | no |
| 4 | Guided Memory | 1 Rouse | Drink a willing vampire's prepared blood to relive their memories and borrow their gifts for a while. | Players Guide | no |
| 4 | Incorporeal Passage | 1 Rouse | Become insubstantial and walk through walls and solid objects. | Corebook | no |
| 4 | Invisible Chains of Binding | 1 Rouse | Make a chain link that pins a target in place and weakens their physical defence. | Players Guide | no |
| 4 | Land's Sustenance | 1 Rouse | Turn a place of power into a hungry domain that later pays you back in Rouse Checks you don't have to make. | Blood Sigils | yes |
| 4 | Riding the Earth's Veins | 1 Rouse | Escape from one place of power through the earth and come out at another. | Blood Sigils | yes |
| 4 | Ward Against Cainites | 1 Rouse | Ward a small object so vampires who touch it are hurt. | Corebook | no |
| 4 | Warding Circle Against Lupines | 1 Rouse | Draw a circle that werewolves cannot cross without harm. | Corebook | no |
| 5 | Creatio Ignis | 1 Rouse | Coat your arms in blood that bursts into flame, so you can wield fire by touch for a scene. | Players Guide | no |
| 5 | Dominion | 1 Rouse | Claim a building so no one else can use Animalism, Auspex, Dominate or Presence inside it. | Players Guide | no |
| 5 | Eden's Bounty | 1 Rouse | Draw small sips of blood from nearby mortals through a tree to ease your Hunger. | Players Guide | no |
| 5 | Elemental Attack | 1 Rouse | Turn your Koldunic element on a target and keep harming them until they escape. Needs Koldunic Sorcery. | Blood Sigils | yes |
| 5 | Escape to True Sanctuary | 1 Rouse | Mark two circles; stepping into one takes you to the other. | Corebook | no |
| 5 | Fisher King | 1 Rouse | Bind your senses to a region the size of a domain and ask true questions about it. | Blood Sigils | yes |
| 5 | Heart of Stone | 1 Rouse | Turn your heart to stone: almost impossible to stake, but your feelings grow cold. | Corebook | no |
| 5 | Shaft of Belated Dissolution | 1 Rouse | Make a stake that, left in a vampire's heart, slowly destroys them. | Corebook | no |
| 5 | Simulacrum Gate | 1 Rouse | Build a replica doorway, with sacrifices, that lets several vampires cross vast distances. | Sabbat: The Black Hand | yes |
| 5 | Warding Circle Against Cainites | 1 Rouse | Draw a circle that vampires cannot cross without harm. | Corebook | no |


## Celerity

### Powers (15)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Cat's Grace |  | Free | Keep your balance on anything, from ledges to wires, without rolling. | Corebook | no |
| 1 | Rapid Reflexes |  | Free | React faster than humanly possible: lose no dice for lack of cover and take a small action each turn for free. | Corebook | no |
| 2 | Fleetness |  | 1 Rouse | Add Celerity to Dexterity rolls outside combat and to defence. | Corebook | no |
| 2 | Rush Job |  | 1 Rouse | Do skilled tasks that would take minutes in a moment, as quick actions. | Players Guide | no |
| 3 | A Thousand Cuts |  | 1 Rouse | Add Celerity to a claw or blade attack that leaves the victim bleeding and open. | Not named (owner confirmed) | yes |
| 3 | Blink |  | 1 Rouse | Dash a long way in a blur to close in or get away. | Corebook | no |
| 3 | Traversal |  | 1 Rouse | Run up walls, across ceilings or over water. | Corebook | no |
| 3 | Weaving |  | 1 Rouse | Dodge gunfire: add Celerity to defence against ranged attacks. Needs Rapid Reflexes. | Players Guide | no |
| 4 | Blurred Momentum |  | 1 Rouse | Move as a blur: attacks with fewer successes than your Celerity miss, even surprise attacks. | Players Guide | no |
| 4 | Draught of Elegance |  | 1 Rouse | Whoever drinks your blood gains half your Celerity for a while. | Corebook | no |
| 4 | Faster Than Light |  | 1 Rouse | Blink through a short stretch of fire or sunlight without being burned. Needs Blink. | Not named (owner confirmed) | yes |
| 4 | Unerring Aim | Auspex 2 | 1 Rouse | Aim and fire or throw at a moving target as if it stood still. | Corebook | no |
| 4 | Unseen Strike | Obfuscate 4 | 2 Rouse | Vanish, appear beside an enemy and strike before they know it. Needs Blink. | Players Guide | no |
| 5 | Lightning Strike |  | 1 Rouse | Strike so fast with fist or weapon that the target cannot defend. | Corebook | no |
| 5 | Split Second |  | 1 Rouse | Act in the instant before something happens, overriding the Storyteller's description. | Corebook | no |


## Dominate

### Powers (15)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Cloud Memory |  | Free | Make someone forget the last few minutes. | Corebook | no |
| 1 | Compel |  | Free | Give a one-word or short command that is obeyed at once. | Corebook | no |
| 1 or 2 | Slavish Devotion | Presence 1 | Free | People you have Dominated are harder for anyone else to Dominate or sway. | Players Guide | no |
| 2 | Dementation | Obfuscate 2 | 1 Rouse per scene | Through conversation, drive a target toward a mental breakdown; a vampire may fall into a Compulsion. | Corebook | no |
| 2 | Domitor's Favor |  | 1 Rouse | Your Blood Bound thralls find it much harder to act against you, for a month. | Players Guide | no |
| 2 | Mesmerize |  | 1 Rouse | Give a longer, more complex command that is carried out at once. | Corebook | no |
| 2 | The Stolen Voice |  | 1 Rouse | Silence a victim: speech, writing, gestures and other communication all fail. | Not named (owner confirmed) | yes |
| 3 | Submerged Directive |  | Free | A Mesmerize command can lie dormant until a trigger you set. Needs Mesmerize. | Corebook | no |
| 3 | The Forgetful Mind |  | 1 Rouse | Rewrite or erase a victim's memories by describing new ones. | Corebook | no |
| 3 or 4 | Implant Suggestion | Presence 1 | 1 Rouse | Change a target's opinion, desire or intention for a while. | Players Guide | no |
| 4 | Ancestral Dominion | Blood Sorcery 2 | 1 Rouse | Command a vampire of your bloodline without eye contact or words. Needs Mesmerize. | Players Guide | no |
| 4 | Rationalize |  | Free | Victims believe whatever they did under Dominate was their own choice. | Corebook | no |
| 4 | Tabula Rasa |  | 2 Rouse | Wipe a restrained victim's memories and identity, leaving their skills and powers. | Sabbat: The Black Hand | yes |
| 5 | Mass Manipulation |  | 1 Rouse on top of the power used | Use another Dominate power on a whole group at once. | Corebook | no |
| 5 | Terminal Decree |  | Free | Your Dominate commands can now lead the victim to harm or kill themselves. | Corebook | no |


## Fortitude

### Powers (19)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Resilience |  | Free | Add Fortitude to your Health track. | Corebook | no |
| 1 | Unswayable Mind |  | Free | Add Fortitude to resist ordinary persuasion, coercion and intimidation. | Corebook | no |
| 2 | Earth's Perseverance |  | 1 Rouse | Root yourself so you cannot be moved unless you choose to. | Players Guide | no |
| 2 | Enduring Beasts | Animalism 1 | 1 Rouse (free on your famulus) | Share some of your toughness with animals you control. | Corebook | no |
| 2 | Invigorating Vitae | Auspex 1 | Free | Your blood heals living people faster than usual. | Players Guide | no |
| 2 | Obdurate | Potence 2 | Free | Keep your footing even when struck by huge force. | Not named (owner confirmed) | yes |
| 2 | Self-Assurance |  | 1 Rouse | Soak superficial Willpower damage in social conflict before it reaches you. | Not named (owner confirmed) | yes |
| 2 | Toughness |  | 1 Rouse | Shrug off superficial damage: reduce it by your Fortitude. | Corebook | no |
| 3 | Calloused Soul |  | Free | Commit a planned atrocity to numb your conscience against further Stains that night. | Not named (owner confirmed) | yes |
| 3 | Defy Bane |  | 1 Rouse | Turn aggravated damage from fire, sunlight and other banes into superficial. | Corebook | no |
| 3 | Fortify the Inner Facade |  | Free | Add Fortitude to resist Auspex and other powers that read or enter your mind. | Corebook | no |
| 3 | Seal the Beast's Maw |  | 2 Rouse | Ignore Hunger for one scene. | Not named (owner confirmed) | yes |
| 3 | Valeren | Auspex 1 | 1 Rouse | Use your blood to heal another vampire's wounds. | Players Guide | no |
| 4 | Draught of Endurance |  | 1 Rouse | Whoever drinks your blood gains half your Fortitude for a while. | Corebook | no |
| 4 | Gorgon's Scales |  | 1 Rouse | Gain a defence that depends on the Resonance you last fed on. | Players Guide | no |
| 4 | Shatter |  | 1 Rouse | While Toughness is up, send some of the damage you absorb back into the attacker or weapon. | Players Guide | no |
| 5 | Flesh of Marble |  | 2 Rouse | Your skin turns to stone: ignore the first source of physical damage each turn. | Corebook | no |
| 5 | Meat Shields |  | 1 Rouse | Draw strength from weak or hurt mortals nearby to raise your Fortitude for a while. | Not named (owner confirmed) | yes |
| 5 | Prowess from Pain |  | 1 Rouse | Wounds no longer slow you; instead they raise your physical Attributes. | Corebook | no |


## Obfuscate

### Powers (20)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Cloak of Shadows |  | Free | Blend into your surroundings while you stay still. | Corebook | no |
| 1 | Mask of Ages |  | 1 Rouse | Look much older or younger until dawn. | Not named (owner confirmed) | yes |
| 1 | Silence of Death |  | Free | Make no sound at all. | Corebook | no |
| 2 | Chimerstry | Presence 1 | 1 Rouse | Create a brief illusion that fools one sense. | Players Guide | no |
| 2 | Doubletalk | Auspex 1 | 1 Rouse | Hide a short private message in ordinary speech that only your chosen listener hears. | Not named (owner confirmed) | yes |
| 2 | Ghost's Passing | Animalism 1 | 1 Rouse | Extend your Obfuscate to animals you control. | Not named (owner confirmed) | yes |
| 2 | Unseen Passage |  | 1 Rouse | Move around while staying hidden. | Corebook | no |
| 2 | Ventriloquism | Auspex 2 | Free | Choose who can and cannot hear you speak. | Not named (owner confirmed) | yes |
| 3 | Fata Morgana | Presence 2 | 1 Rouse | Create a detailed illusion that fools several senses for everyone who perceives it. | Players Guide | no |
| 3 | Ghost in the Machine |  | Free | Your Obfuscate works on cameras and screens too. | Corebook | no |
| 3 | Guise of the Departed | Oblivion 1 | 1 Rouse | Touch a fresh corpse to take on its looks and manner until dawn. | Not named (owner confirmed) | yes |
| 3 | Mask of Isolation | Dominate 1 | 1 Rouse | Make a victim unrecognisable, even to people who know them well. | Sabbat: The Black Hand | yes |
| 3 | Mask of a Thousand Faces |  | 1 Rouse | Look like a forgettable stranger who belongs where you are. | Corebook | no |
| 3 | Mental Maze | Dominate 1 | 1 Rouse | Trap someone in a place by hiding every exit from them. | Players Guide | no |
| 3 | Mind Masque | Dominate 2 | 1 Rouse | Show a false personality to anyone who reads your mind or aura by supernatural means. | Players Guide | no |
| 4 | Conceal | Auspex 3 | 1 Rouse | Hide an object as big as a car or a small house from notice. | Corebook | no |
| 4 | Seclusion | Dominate 1 | 1 Rouse | Blind a victim to everyone around them, leaving them alone and lost. | Not named (owner confirmed) | yes |
| 4 | Vanish |  | As the power used | Use Cloak of Shadows or Unseen Passage even while someone is watching you. | Corebook | no |
| 5 | Cloak the Gathering |  | 1 Rouse on top of the power used | Extend your Obfuscate to the people around you. | Corebook | no |
| 5 | Impostor's Guise |  | 1 Rouse | Take on the exact looks and voice of a specific person. Needs Mask of a Thousand Faces. | Corebook | no |


## Oblivion

### Powers (21)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ashes to Ashes |  | 1 Rouse | Use your blood to dissolve a corpse (not a vampire's) into ash. | Players Guide | no |
| 1 | Binding Fetter |  | Free | Spot the objects, places and people that hold ghosts to the world. | Players Guide | no |
| 1 | Oblivion's Sight |  | Free | See in total darkness and see ghosts. | Players Guide (first in Chicago by Night) | no |
| 1 | Shadow Cloak |  | Free | Wrap yourself in shadow to hide better or look more menacing. | Players Guide (first in Chicago by Night) | no |
| 2 | Arms of Ahriman | Potence 2 | 1 Rouse | Summon shadow tendrils that grab or strike; you can do nothing else while they act. | Players Guide (first in Chicago by Night) | no |
| 2 | Fatal Prediction | Auspex 2 | 1 Rouse | Curse a mortal so harm and death find them more easily for a day. | Players Guide | no |
| 2 | Shadow Cast |  | 1 Rouse | Create a shadow of yourself that you control and can work other Oblivion powers through. | Players Guide (first in Chicago by Night) | no |
| 2 | Where the Shroud Thins |  | 1 Rouse | Sense how thin the barrier to the land of the dead is across an area. | Players Guide | no |
| 3 | Aura of Decay |  | 1 Rouse | Rot, sicken and wither everything around you. | Players Guide | no |
| 3 | Passion Feast | Fortitude 2 | Free | Feed on a ghost's passions instead of blood, easing Hunger while hurting the ghost. | Players Guide | no |
| 3 | Shadow Perspective |  | 1 Rouse | See and hear from any shadow you can see. | Players Guide (first in Chicago by Night) | no |
| 3 | Shadow Servant | Auspex 1 | 1 Rouse | Send a piece of your shadow out on its own to spy or frighten. | Players Guide | no |
| 3 | Touch of Oblivion |  | 1 Rouse | Wither a body part with a touch, dealing aggravated damage and a crippling injury. | Players Guide (first in Chicago by Night) | no |
| 4 | Necrotic Plague |  | 1 Rouse | Infect a mortal by touch with a wasting disease that can spread. | Players Guide | no |
| 4 | Profane the Sanctified |  | 1 Rouse | Rot holy symbols or briefly smother a believer's protective faith. | Not named (owner confirmed) | yes |
| 4 | Stygian Shroud |  | 1 Rouse | Spread a smothering darkness over an area that blinds and muffles. | Players Guide (first in Chicago by Night) | no |
| 5 | Shadow Step |  | 1 Rouse | Step into one shadow and come out of another you can see. | Players Guide (first in Chicago by Night) | no |
| 5 | Skuld Fulfilled |  | 2 Rouse | Bring back old illnesses or injuries a victim had recovered from; ghouls start to age again. | Players Guide | no |
| 5 | Tenebrous Avatar |  | 2 Rouse | Become a flat living shadow that only fire and sunlight can harm. | Players Guide (first in Chicago by Night) | no |
| 5 | The Darkness Within |  | 2 Rouse | Draw out a victim's violent shadow-self as a hostile double that tries to destroy them. | Not named (owner confirmed) | yes |
| 5 | Withering Spirit |  | 2 Rouse | Eat away at a victim's spirit with aggravated Willpower damage, risking their soul. | Players Guide | no |

### Ceremonies (16)

| Level | Ceremony | Needs power | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Summon Spirit | Binding Fetter | 1 Rouse | Call a named ghost to you through one of its Fetters; it need not obey. | Cults of the Blood Gods | no |
| 1 | The Gift of False Life | Ashes to Ashes | 1 Rouse | Animate prepared corpses to carry out one simple order. | Cults of the Blood Gods | no |
| 1 | Traveler's Call | Oblivion's Sight | 1 Rouse | Send a vision of where you are to call another follower of Shalim to you. | Players Guide | no |
| 2 | Awaken the Homuncular Servant | Where the Shroud Thins | 1 Rouse | Make a spy or stalker out of a severed body part or a small dead animal. | Cults of the Blood Gods | no |
| 2 | Blinding the Alloy Eye | Shadow Cast | 1 Rouse | Bind a death-spirit to spoil the cameras and surveillance nearby for a scene. | Sabbat: The Black Hand | yes |
| 2 | Compel Spirit | Where the Shroud Thins | 1 Rouse | Force a nearby ghost to serve you for a limited task. | Cults of the Blood Gods | no |
| 3 | Harrowhaunt | Aura of Decay | 1 Rouse | Make a place give off supernatural dread that drives mortals away and can frighten vampires into frenzy. | Sabbat: The Black Hand | yes |
| 3 | Host Spirit | Aura of Decay | 1 Rouse | Let a ghost into your body to gain strength and health, at the risk of being possessed. | Cults of the Blood Gods | no |
| 3 | Name of the Father | Shadow Perspective | 1 Rouse | Call on Shalim to drown a victim in darkness and despair until they can't move. | Players Guide | no |
| 3 | Shambling Hordes | Aura of Decay | 1 Rouse | Raise several aggressive corpses that obey you and attack others when left idle. | Cults of the Blood Gods | no |
| 4 | Befoul Vessel | Touch of Oblivion | 1 Rouse | Taint a mortal's blood so vampires who feed on them gain Hunger instead of easing it. | Sabbat: The Black Hand | yes |
| 4 | Bind the Spirit | Necrotic Plague | 1 Rouse | Tie a ghost you have compelled to a place or person, so its strongest feelings haunt them. | Cults of the Blood Gods | no |
| 4 | Split the Shroud | Necrotic Plague | 1 Rouse | Tear open the barrier to the land of the dead so it is easier to cross, and ghosts can come through. | Cults of the Blood Gods | no |
| 5 | Ex Nihilo | Withering Spirit | 3 Rouse | Step bodily into the land of the dead with companions, staying until you end it or are destroyed. | Cults of the Blood Gods | no |
| 5 | Lazarene Blessing | Skuld Fulfilled | 1 Rouse | Give a freshly dead body to a willing ghost, bringing it back to a fragile copy of life. | Cults of the Blood Gods | no |
| 5 | Pit of Contemplation | Tenebrous Avatar | 1 Rouse | Open a doorway into the void that drags victims into an empty, black prison. | Players Guide | no |


## Potence

### Powers (14)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Lethal Body |  | Free | Your bare hands can deal aggravated damage to mortals and punch through armour. | Corebook | no |
| 1 | Soaring Leap |  | Free | Jump huge distances, up and across. | Corebook | no |
| 2 | Prowess |  | 1 Rouse | Add Potence to unarmed damage and feats of Strength. | Corebook | no |
| 2 | Relentless Grasp |  | 1 Rouse | Once you grab hold, add Potence as automatic successes to keep your grip. | Players Guide | no |
| 3 | Brutal Feed |  | Free | Drain a person in seconds, doing aggravated damage as you feed. | Corebook | no |
| 3 | Exuberance |  | Free | Push your Potence beyond its rating at the risk of aggravated harm to yourself. | Not named (owner confirmed) | yes |
| 3 | Spark of Rage | Presence 3 | 1 Rouse | Add Potence when inciting violence; vampires may have to resist frenzy. | Corebook | no |
| 3 | Uncanny Grip |  | 1 Rouse | Cling to walls and ceilings by digging in your fingers. | Corebook | no |
| 3 | Wrecker |  | Free | Add double Potence when smashing objects. Needs Prowess. | Players Guide | no |
| 4 | Crash Down |  | 1 Rouse | Land from Soaring Leap with a blow that harms everyone near where you land. Needs Soaring Leap. | Players Guide | no |
| 4 | Draught of Might |  | 1 Rouse | Whoever drinks your blood gains half your Potence for a while. | Corebook | no |
| 5 | Earthshock |  | 2 Rouse | Strike the ground to send out a shockwave that knocks people down. | Corebook | no |
| 5 | Fist of Caine |  | 1 Rouse | Your unarmed attacks deal aggravated damage to vampires and mortals alike. | Corebook | no |
| 5 | Subtle Hammer |  | Free | Put your full strength into tiny movements, as quick actions. | Players Guide | no |


## Presence

### Powers (18)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Awe |  | Free | Become magnetic: add Presence to persuasion and performance. | Corebook | no |
| 1 | Daunt |  | Free | Become frightening: add Presence to intimidation, and people hesitate to attack you. | Corebook | no |
| 1 | Eyes of the Serpent | Protean 1 | Free | Freeze a mortal in place with your gaze. | Players Guide | no |
| 2 | Lingering Kiss |  | Free | Mortals you feed on crave your bite and are easier for you to sway. | Corebook | no |
| 2 | Melpominee |  | Free | Use your Presence powers through your voice alone, on people who only hear you. | Players Guide | no |
| 3 | Dread Gaze |  | 1 Rouse | Terrify someone into fleeing or freezing; vampires may fall into fear frenzy. | Corebook | no |
| 3 | Entrancement |  | 1 Rouse | Make someone infatuated with you, eager to please. | Corebook | no |
| 3 | Invigorating Display |  | 1 Rouse | After a good performance, draw the crowd's heightened Resonance into yourself. | Not named (owner confirmed) | yes |
| 3 | Passion Leech | Auspex 2 | 1 Rouse | Drain a mortal's strong emotion to feel more human for a while, leaving them empty. | Not named (owner confirmed) | yes |
| 3 | Thrown Voice | Auspex 1 | 1 Rouse | Make your voice come from anywhere you can see. | Players Guide | no |
| 3 | True Love's Face | Obfuscate 3 | 1 Rouse | Appear to someone as the person they love or fear most. | Players Guide | no |
| 4 | Inflame Desire | Obfuscate 1 | 1 Rouse | Touch someone to turn their current desire into an obsession for the scene. | Not named (owner confirmed) | yes |
| 4 | Irresistible Voice | Dominate 1 | Free | Use Dominate with your voice alone, without eye contact. | Corebook | no |
| 4 | Suffuse the Edifice |  | As the power used | Fill a building with your Awe, Daunt or Majesty so everyone inside feels it. | Players Guide | no |
| 4 | Summon |  | 1 Rouse | Call to you someone you have used Presence on or who has tasted your blood. | Corebook | no |
| 4 | Wingman |  | 1 Rouse | Lend one of your active Presence powers to a willing vampire to project instead of you. | Not named (owner confirmed) | yes |
| 5 | Majesty |  | 2 Rouse | Become so commanding that no one can act against you without a struggle. | Corebook | no |
| 5 | Star Magnetism |  | 1 Rouse on top of the power used | Your Presence powers work through live video and phone calls. | Corebook | no |


## Protean

### Powers (19)

| Level | Power | Amalgam | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Eyes of the Beast |  | Free | See in total darkness; your glowing eyes unsettle mortals. | Corebook | no |
| 1 | Squirm |  | Free | Dislocate and soften your body to slip restraints or squeeze through gaps. | Not named (owner confirmed) | yes |
| 1 | Weight of the Feather |  | Free | Become weightless: falls and throws don't hurt you. | Corebook | no |
| 2 | Feral Weapons |  | 1 Rouse | Grow claws or fangs that deal extra damage, aggravated to mortals. | Corebook | no |
| 2 | Serpent's Kiss |  | 1 Rouse | Grow hollow fangs that pump your blood into a victim when you bite or kiss. | Not named (owner confirmed) | yes |
| 2 | The False Sip | Fortitude 1 | 1 Rouse | Hold swallowed blood apart from your body for a scene, avoiding its effects until you spit it out. | Not named (owner confirmed) | yes |
| 2 | Vicissitude | Dominate 2 | 1 Rouse | Reshape your own skin, muscle and bone. | Players Guide | no |
| 3 | Earth Meld |  | 1 Rouse | Sink into bare earth or stone to rest safely. | Corebook | no |
| 3 | Fleshcrafting | Dominate 2 | 1 Rouse | Reshape another creature's body. Needs Vicissitude. | Players Guide | no |
| 3 | Masque of Death | Oblivion 2 | 1 Rouse | Take on the look of a corpse; lying still, you can endure harm. | Not named (owner confirmed) | yes |
| 3 | Shapechange |  | 1 Rouse | Turn into an animal about your own size. | Corebook | no |
| 4 | Horrid Form | Dominate 2 | 1 Rouse | Twist into a monstrous fighting form. Needs Vicissitude. | Players Guide | no |
| 4 | Metamorphosis |  | 1 Rouse | Turn into animals larger or smaller than you. Needs Shapechange. | Corebook | no |
| 5 | Face of the Victim |  | 1 Rouse | Take on the looks and voice of the last person you fed on. | Not named (owner confirmed) | yes |
| 5 | Mist Form |  | 1 to 3 Rouse | Turn into mist that only fire, sunlight and spirits can harm. | Corebook | no |
| 5 | One with the Land | Animalism 2 | 2 Rouse | Merge with the ground or a building and sense what happens across the area. Needs Earth Meld. | Players Guide | no |
| 5 | Swarm |  | 2 Rouse | Break apart into a swarm of small creatures that can attack several targets at once. | Not named (owner confirmed) | yes |
| 5 | The Heart of Darkness | Fortitude 2 | Free | Take out and hide your heart: staking you becomes much harder, but remorse grows dull. | Players Guide | no |
| 5 | The Unfettered Heart |  | Free | Your heart moves around in your chest, so you are much harder to stake. | Corebook | no |


## Thin-blood Alchemy

### Formulae (42)

| Level | Formula | Cost | Effect | Source | Checked |
| --- | --- | --- | --- | --- | --- |
| 1 | Body Paint | 1 Rouse | Make tattoo ink that marks even vampire skin for good, and can change its design later. | Blood Sigils | yes |
| 1 | Checkout Time | 1 Rouse | Put a vampire into a corpse-like torpor until a time written down beforehand, keeping them safe through the day. | Blood Sigils | yes |
| 1 | Elevate | 1 Rouse | Brew a party drug that brings euphoria, sharper Dexterity and stronger sensations. | Blood Sigils | yes |
| 1 | Far Reach | 1 Rouse | Move, hold or throw objects or people with your mind. | Corebook | no |
| 1 | Food Stain | 1 Rouse | Mark a vessel so you will recognise the next person who drinks from them. | Blood Sigils | yes |
| 1 | Haze | 1 Rouse | Wrap yourself in a mist that follows you and makes you hard to recognise or hit at range. | Corebook | no |
| 1 | Mercurian Tongue | 1 Rouse | Speak the native language of the mortal whose blood went into the formula. | Players Guide | no |
| 1 | Plug-In | 1 Rouse | Give off a weak electric current to power small devices by touch. | Players Guide | no |
| 1 | Portable Shade | 1 Rouse | Brew a sunscreen that holds off daylight damage for a few hours. | Sabbat: The Black Hand | yes |
| 1 | Profane Hieros Gamos | 1 Rouse | Permanently change your body's sex. | Corebook | no |
| 1 | Speak from the Heart | 1 Rouse | Hide a short message, image or feeling in a carrier's blood for the next drinker to receive. | Blood Sigils | yes |
| 2 | Advanced Torpor | 1 Rouse | Bring on a torpor that heals better and, for thin-bloods, can hold Hunger steady. | Blood Sigils | yes |
| 2 | Blacklight Surprise | 1 Rouse | Make ultraviolet light burn vampires like weak sunlight and set off terror frenzy. | Blood Sigils | yes |
| 2 | Blue State | 1 Rouse | Make a target fixate on the next time an ally betrays them or breaks a Conviction. | Blood Sigils | yes |
| 2 | Envelop | 1 Rouse | Wrap a target in clinging mist that blinds them and chokes mortals. | Corebook | no |
| 2 | Friends List | 1 Rouse | See silver threads linking mortals to the Kindred they are tied to. | Players Guide | no |
| 3 | Chemically-Induced Flashback | 1 Rouse | Mix Ashe with something a destroyed vampire owned to relive one of their memories. | Players Guide | no |
| 3 | Concoct Ashe | Free | Distil a destroyed vampire's ashes into Ashe, a risky drug that carries a trace of their power. | Players Guide | no |
| 3 | Defractionate | 1 Rouse | Make an additive that restores old bagged medical blood so vampires can feed on it. | Corebook | no |
| 3 | Diamond Skin | 1 Rouse | Harden your skin so some aggravated damage from cuts, stabs or blows becomes superficial. | Blood Sigils | yes |
| 3 | Fireskin | 1 Rouse | Heat your body: ignore fire for a scene and add burns to your touch attacks. | Blood Sigils | yes |
| 3 | Hospital Chains | 1 Rouse | Stop a wounded target from healing physical damage for several days. | Blood Sigils | yes |
| 3 | Mandagloire | 1 Rouse | Give off a noxious gas that paralyses mortals and cramps supernatural creatures. | Players Guide | no |
| 3 | Martian Purity | 1 Rouse | Burn a blood-borne disease out through the carrier's skin in a painful flare. | Blood Sigils | yes |
| 3 | Mask Off | 1 Rouse | Release a gas that strips the Blush of Life from true vampires caught in it. | Blood Sigils | yes |
| 3 | On-Demand Sunburn | 1 Rouse | Store one charge of sunlight in your body to burn yourself and a target. | Sabbat: The Black Hand | yes |
| 3 | Rumor | 1 Rouse | Make a target believe they freely agreed with a statement. | Players Guide | no |
| 3 | TLC | 1 Rouse | Treat animal blood so vampires can feed on it as if it were human. | Blood Sigils | yes |
| 3 | Tank | 1 Rouse | Reduce the first damage you take in a scene. | Players Guide | no |
| 3 | Troll the Pious | 1 Rouse | Smear a paste on a person, object or place that unsettles the religious and pains the faithful. | Blood Sigils | yes |
| 4 | Airborne Momentum | 1 Rouse | Fly or float at running speed for a scene. | Corebook | no |
| 4 | Copycat | 1 Rouse | Blur your face and hair toward a blood donor's looks for a short disguise. | Blood Sigils | yes |
| 4 | Discipline Channeling | Free | Adjust Ashe so its user can briefly use one or two Discipline powers of the destroyed vampire. | Players Guide | no |
| 4 | Half-Living Conductor | 1 Rouse | Shrug off electrical harm and throw electricity as a ranged attack. | Blood Sigils | yes |
| 4 | Red State | 1 Rouse | Erase a target's memory of one trusted ally's next betrayal or harmful act. | Blood Sigils | yes |
| 4 | Short Circuit | 1 Rouse | Quietly overload electronics or wiring by touch. | Players Guide | no |
| 4 | Toxic Personality | 1 Rouse | Sweat a caustic bile that eats through materials and strengthens your touch attacks. | Players Guide | no |
| 4 | Vitae MSG | 1 Rouse | Make a vessel's blood irresistible, pushing nearby vampires to feed. | Blood Sigils | yes |
| 5 | Awaken the Sleeper | 1 Rouse | Make an elixir that, mixed into human blood, wakes a vampire from torpor. | Corebook | no |
| 5 | Flowering Amaranth | 1 Rouse | Let several thin-bloods share one diablerie so each gains a first dot of the victim's clan Discipline. | Players Guide | no |
| 5 | Moment of Clarity | 1 Rouse | Clear your mind for a while: resist mental Disciplines and keep the Beast out of your choices. | Players Guide | no |
| 5 | Saturn's Flux | 1 Rouse | Break a Blood Bond within a day through a painful purge that can cause political trouble. | Blood Sigils | yes |


## Left out for now

The owner ruled these out on 2026-12-03: they come from Tattered Facade, Trails of Ash and Bone, Forbidden Religions or
Let the Streets Run Red, or are not in an approved book. They stay listed here so they can be brought back if that
decision changes. Don't offer them in the app.

| Discipline | Kind | Level | Name | Book |
| --- | --- | --- | --- | --- |
| Blood Sorcery | Ritual | 1 | Bloody Message | Let the Streets Run Red |
| Blood Sorcery | Ritual | 1 | Enrich the Blood | Forbidden Religions |
| Blood Sorcery | Ritual | 1 | Letter Ward | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 2 | Enhance Dyscrasia | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 2 | The Shroud of Silence | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 3 | Bloodless Feast | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 3 | Grim Chrysalis | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 3 | Herd Ward | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 3 | Sleep of Judas | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 4 | Seek the Gathered Vitae | Not given (owner: leave out) |
| Blood Sorcery | Ritual | 4 | The Balm of Bathory | Not given (owner: leave out) |
| Oblivion | Ceremony | 2 | Maw of Ahriman | Not given (owner: leave out) |
| Oblivion | Ceremony | 3 | Craft Flesh Golem | Tattered Facade |
| Oblivion | Ceremony | 3 | Create Corpse Suit | Tattered Facade |
| Oblivion | Ceremony | 3 | Fortezza Sindonica | Trails of Ash and Bone |
| Oblivion | Ceremony | 3 | Knit the Veil | Not given (owner: leave out) |
| Oblivion | Ceremony | 4 | Bind to Mortal Form | Not given (owner: leave out) |
| Oblivion | Ceremony | 4 | Death Rattle | Not given (owner: leave out) |
| Oblivion | Ceremony | 5 | Gift of True Life | Not given (owner: leave out) |
| Thin-blood Alchemy | Formula | 3 | Bleed Out | Tattered Facade |
| Thin-blood Alchemy | Formula | 3 | Saraimu | Tattered Facade |
| Thin-blood Alchemy | Formula | 5 | Da Bomb | Tattered Facade |
