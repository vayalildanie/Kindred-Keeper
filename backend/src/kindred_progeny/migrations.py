"""Migration chain: every supported source version maps to a step toward CURRENT_VERSION.

This is the only place in backend/src allowed to spell out version literals.
"""

from collections.abc import Callable
from copy import deepcopy

from .version import CURRENT_VERSION

Step = Callable[[dict], tuple[dict, list[str]]]


class UnsupportedVersion(ValueError):
    pass


def _legacy_rules(data: dict) -> tuple[dict, list[str]]:
    """Legacy shape fixes shared by Progeny 11 and progeny_1.0.0. Mutates `data` (a copy)."""
    warnings: list[str] = []

    # The old templates sometimes put hunger at the root. Canonical state lives
    # in ephemeral, shared by Core and Combat, rather than copied between pages.
    state = data.setdefault("ephemeral", {})
    advance = data.setdefault("advance", {})
    if isinstance(state, dict) and isinstance(advance, dict):
        if "hunger" in data:
            hunger = data.pop("hunger")
            if "hunger" in state and state["hunger"] != hunger:
                raise ValueError("Conflicting hunger and ephemeral.hunger values")
            state.setdefault("hunger", hunger)
        for old, target, source in (
            ("experience", "xpTotal", data),
            ("experienceSpent", "xpSpent", state),
            ("notes", "notes", data),
        ):
            if old in source:
                value = source.pop(old)
                if target in advance and advance[target] != value:
                    raise ValueError(f"Conflicting {old} and advance.{target} values")
                advance.setdefault(target, value)

    # Upstream v11 prefixes built-in discipline IDs with official:.
    levels = data.get("disciplineLevels", {})
    if isinstance(levels, dict):
        normalized = {}
        for key, value in levels.items():
            name = key.removeprefix("official:")
            if name in normalized and normalized[name] != value:
                raise ValueError(f"Conflicting disciplineLevels for {name}")
            normalized[name] = value
        data["disciplineLevels"] = normalized
    return data, warnings


# Frozen copy of the complete 1.0.1 default text. Never edit: it is history.
_TEXT_DEFAULTS_101 = {
    "tabs.core": "Core",
    "tabs.powers": "Powers",
    "tabs.story": "Story",
    "tabs.advance": "Advance",
    "tabs.combat": "Combat",
    "core.game": "Vampire: the Masquerade V5",
    "core.number": "NO.",
    "core.generation": "Generation",
    "core.bloodPotency": "Blood Potency",
    "core.predatorType": "Predator",
    "core.attributes": "Attributes",
    "core.skills": "Skills",
    "groups.physical": "Physical",
    "groups.social": "Social",
    "groups.mental": "Mental",
    "core.disciplines": "Disciplines",
    "core.vitals": "Vitals",
    "vitals.health": "Health",
    "vitals.willpower": "Willpower",
    "vitals.humanity": "Humanity",
    "vitals.hunger": "Hunger",
    "core.baneCompulsion": "Bane & Compulsion",
    "core.bane": "Clan Bane",
    "core.compulsion": "Compulsion",
    "core.advantagesFlaws": "Advantages & Flaws",
    "core.flaws": "Flaws",
    "core.convictionsTouchstones": "Convictions & Touchstones",
    "core.touchstones": "Touchstones",
    "core.ambition": "Ambition",
    "core.desire": "Desire",
    "core.attributeHint": "Spread: one 4, three 3, four 2, one 1 (dots above the base 1).",
    "core.skillHint": (
        "Distribution: Jack (1×3, 8×2, 10×1) · Balanced (3×3, 5×2, 7×1) · "
        "Specialist (1×4, 3×3, 3×2, 3×1)."
    ),
    "core.vitalsHint": "Health = Stamina + 3 · Willpower = Composure + Resolve.",
    "powers.title": "Powers & Rituals",
    "powers.discipline": "Discipline",
    "powers.rituals": "Blood Sorcery / Rituals",
    "powers.ceremonies": "Ceremonies",
    "powers.pool": "Pool",
    "powers.cost": "Cost",
    "powers.ritualGuideTitle": "How Rituals Work",
    "powers.ritualGuide": (
        "1 Rouse + 5 min per level to cast; roll Intelligence + Blood Sorcery "
        "vs Difficulty (ritual level + 1)."
    ),
    "powers.reminder": "Confirm each power’s dot level from the book before assigning.",
    "story.title": "Story & Ties",
    "story.history": "History",
    "story.appearance": "Appearance & Demeanor",
    "story.haven": "Haven",
    "story.relationships": "Relationships",
    "story.relationshipName": "Name",
    "story.relationshipRole": "Role",
    "story.relationshipNote": "Note",
    "story.tenets": "Chronicle Tenets",
    "story.coterie": "Coterie",
    "advance.title": "Advancement & Inventory",
    "advance.experience": "Experience",
    "advance.total": "Total",
    "advance.spent": "Spent",
    "advance.available": "Available",
    "advance.date": "Date",
    "advance.bought": "Bought",
    "advance.cost": "Cost",
    "advance.planned": "Planned purchases",
    "advance.inventory": "Inventory & Gear",
    "advance.feeding": "Feeding & Resonance",
    "advance.predatorType": "Predator Type",
    "advance.resonance": "Resonance",
    "advance.night": "Night",
    "advance.prey": "Prey / Resonance",
    "advance.hunger": "Hunger",
    "combat.title": "Combat Quick-Reference",
    "combat.trackers": "Trackers",
    "combat.pools": "Your key pools",
    "combat.close": "Attack (close)",
    "combat.ranged": "Attack (ranged)",
    "combat.defense": "Defense / dodge",
    "combat.alert": "Alert / spot",
    "combat.referenceTitle": "V5 combat reference",
    "combat.trackerHint": "Click a Health/Willpower box to cycle blank → superficial → aggravated.",
    "combat.reminder": "Initiative & defense conventions vary by table — confirm with your ST.",
    "notes": "Notes",
    "attributes.strength": "Strength",
    "attributes.dexterity": "Dexterity",
    "attributes.stamina": "Stamina",
    "attributes.charisma": "Charisma",
    "attributes.manipulation": "Manipulation",
    "attributes.composure": "Composure",
    "attributes.intelligence": "Intelligence",
    "attributes.wits": "Wits",
    "attributes.resolve": "Resolve",
    "skills.athletics": "Athletics",
    "skills.brawl": "Brawl",
    "skills.craft": "Craft",
    "skills.drive": "Drive",
    "skills.firearms": "Firearms",
    "skills.larceny": "Larceny",
    "skills.melee": "Melee",
    "skills.stealth": "Stealth",
    "skills.survival": "Survival",
    "skills.animal ken": "Animal Ken",
    "skills.etiquette": "Etiquette",
    "skills.insight": "Insight",
    "skills.intimidation": "Intimidation",
    "skills.leadership": "Leadership",
    "skills.performance": "Performance",
    "skills.persuasion": "Persuasion",
    "skills.streetwise": "Streetwise",
    "skills.subterfuge": "Subterfuge",
    "skills.academics": "Academics",
    "skills.awareness": "Awareness",
    "skills.finance": "Finance",
    "skills.investigation": "Investigation",
    "skills.medicine": "Medicine",
    "skills.occult": "Occult",
    "skills.politics": "Politics",
    "skills.science": "Science",
    "skills.technology": "Technology",
}


def _text_101_to_102(data: dict) -> tuple[dict, list[str]]:
    """1.0.2 keeps only per-sheet text overrides; drop entries equal to the 1.0.1 defaults."""
    text = data.get("text")
    if isinstance(text, dict):
        data["text"] = {
            key: value
            for key, value in text.items()
            if not (isinstance(value, str) and _TEXT_DEFAULTS_101.get(key) == value)
        }
    return data, []


# source version -> (fixed target version, step); each step goes to the next version,
# never straight to CURRENT_VERSION. Native Progeny 11 is an int and
# enters at its own step.
STEPS: dict[str | int, tuple[str, Step]] = {
    11: ("progeny_1.0.1", _legacy_rules),
    "progeny_1.0.0": ("progeny_1.0.1", _legacy_rules),
    "progeny_1.0.1": ("progeny_1.0.2", _text_101_to_102),
}


def _supported() -> str:
    return ", ".join(str(v) for v in (*STEPS, CURRENT_VERSION))


def migrate_to_current(raw: object) -> tuple[dict, list[str]]:
    """Return (data at CURRENT_VERSION, warnings). Never mutates `raw`."""
    if not isinstance(raw, dict):
        raise ValueError("Character must be a JSON object")
    source = raw.get("version")
    data = deepcopy(raw)
    warnings: list[str] = []
    version = source
    while version != CURRENT_VERSION:
        usable = isinstance(version, (str, int)) and not isinstance(version, bool)
        if not usable or version not in STEPS:
            raise UnsupportedVersion(f"Unsupported version {source!r}; supported: {_supported()}")
        target, step = STEPS[version]
        data, step_warnings = step(data)
        warnings.extend(step_warnings)
        data["version"] = target
        data.setdefault("sourceVersion", source)
        version = target
    return data, warnings
