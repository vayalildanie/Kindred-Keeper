"""Explicit version handling, then one normalization/validation path."""

from dataclasses import dataclass

from .defaults import ATTRIBUTES, CLANS, SKILLS, clan_key
from .migrations import migrate_to_current
from .models import Character


@dataclass(frozen=True)
class Interpretation:
    character: Character
    warnings: tuple[str, ...]


def _merge_predator(data: dict, warnings: list[str]) -> None:
    """predatorType.name is the only predator source. Mutates `data` (already a copy)."""
    predator_type = data.get("predatorType")
    if predator_type is None:
        predator_type = data["predatorType"] = {}
    if not isinstance(predator_type, dict):
        return  # model validation reports the bad shape
    advance = data.get("advance")
    sources = [("predator", data, "predator")]
    if isinstance(advance, dict):
        sources.append(("advance.predatorType", advance, "predatorType"))
    for label, holder, key in sources:
        if key not in holder:
            continue
        value = holder.pop(key)
        name = predator_type.get("name", "")
        if value in ("", None) or value == name:
            continue
        if name in ("", None):
            predator_type["name"] = value
            warnings.append(f"{label}: moved into predatorType.name")
        else:
            raise ValueError(f"{label} conflicts with predatorType.name")


def interpret(raw: object) -> Interpretation:
    """Normalize without mutating the input. Unknown versions fail, custom fields survive."""
    data, warnings = migrate_to_current(raw)
    _merge_predator(data, warnings)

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
