"""Explicit version handling, then one normalization/validation path."""

from copy import deepcopy
from dataclasses import dataclass

from .defaults import ATTRIBUTES, CLANS, SKILLS, clan_key
from .migrations import LEGACY_VERSION_1_0_0
from .models import Character
from .version import CURRENT_VERSION


@dataclass(frozen=True)
class Interpretation:
    character: Character
    warnings: tuple[str, ...]


def interpret(raw: object) -> Interpretation:
    """Normalize without mutating the input. Unknown versions fail, custom fields survive."""
    if not isinstance(raw, dict):
        raise ValueError("Character must be a JSON object")
    version = raw.get("version")
    if not (
        version in (LEGACY_VERSION_1_0_0, CURRENT_VERSION)
        or (type(version) is int and version == 11)
    ):
        raise ValueError(
            f"Unsupported version {version!r}; "
            f"expected {LEGACY_VERSION_1_0_0}, {CURRENT_VERSION}, or 11"
        )

    data = deepcopy(raw)
    warnings: list[str] = []
    data["version"] = CURRENT_VERSION
    data.setdefault("sourceVersion", version)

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

    character = Character.model_validate(data)
    if not character.clan.strip():
        warnings.append("clan: missing; using noir unless an explicit theme was supplied")
    elif clan_key(character.clan) not in CLANS:
        warnings.append(f"clan: {character.clan!r} has no built-in theme; custom text is retained")
    for section, known in (("attributes", ATTRIBUTES), ("skills", SKILLS)):
        for key in getattr(character, section):
            if key not in known:
                warnings.append(f"{section}.{key}: custom/unknown trait ID retained")

    # Rating is NOT the number of purchased powers. Only infer when no rating
    # exists; report this fallback so an author can supply the actual rating.
    inferred: dict[str, int] = {}
    for power in character.disciplines:
        if power.discipline and power.discipline not in character.disciplineLevels:
            inferred[power.discipline] = max(inferred.get(power.discipline, 0), power.level)
    for name, level in inferred.items():
        character.disciplineLevels[name] = level
        warnings.append(f"disciplineLevels.{name}: inferred {level} from highest power level")

    return Interpretation(character, tuple(warnings))
