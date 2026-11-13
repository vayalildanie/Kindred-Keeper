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


# source version -> (fixed target version, step); each step goes to the next version,
# never straight to CURRENT_VERSION. Native Progeny 11 is an int and
# enters at its own step.
STEPS: dict[str | int, tuple[str, Step]] = {
    11: ("progeny_1.0.1", _legacy_rules),
    "progeny_1.0.0": ("progeny_1.0.1", _legacy_rules),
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
