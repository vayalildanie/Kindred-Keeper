import json
from copy import deepcopy
from pathlib import Path

import pytest

from kindred_progeny.migrations import (
    _TEXT_DEFAULTS_101,
    STEPS,
    UnsupportedVersion,
    migrate_to_current,
)
from kindred_progeny.version import CURRENT_VERSION

LEGACY = [11, "progeny_1.0.0"]
PREVIOUS = "progeny_1.0.1"


@pytest.mark.parametrize("raw", [[], None, "x", 3])
def test_non_object_inputs_are_rejected(raw):
    with pytest.raises(ValueError, match="Character must be a JSON object"):
        migrate_to_current(raw)


@pytest.mark.parametrize("version", ["progeny_9.9.9", 12, "__missing__"])
def test_unknown_version_names_supported_versions(version):
    raw = {} if version == "__missing__" else {"version": version}
    with pytest.raises(UnsupportedVersion) as exc:
        migrate_to_current(raw)
    message = str(exc.value)
    assert message.endswith("supported: 11, progeny_1.0.0, progeny_1.0.1, " + CURRENT_VERSION)


def test_current_version_passes_through_unchanged():
    raw = {"version": CURRENT_VERSION, "name": "Ana", "ephemeral": {"hunger": 2}}
    data, warnings = migrate_to_current(raw)
    assert data == raw
    assert warnings == []


@pytest.mark.parametrize("version", LEGACY)
def test_v11_and_100_apply_legacy_rules(version):
    data, _ = migrate_to_current(
        {
            "version": version,
            "hunger": 3,
            "experience": 10,
            "disciplineLevels": {"official:presence": 2},
        }
    )
    assert data["version"] == CURRENT_VERSION
    assert data["sourceVersion"] == version
    assert data["ephemeral"]["hunger"] == 3
    assert "hunger" not in data
    assert data["advance"]["xpTotal"] == 10
    assert data["disciplineLevels"] == {"presence": 2}
    with pytest.raises(ValueError, match="Conflicting hunger and ephemeral.hunger values"):
        migrate_to_current({"version": version, "hunger": 1, "ephemeral": {"hunger": 2}})


@pytest.mark.parametrize("version", [*LEGACY, PREVIOUS, CURRENT_VERSION])
def test_input_is_never_mutated(version):
    raw = {
        "version": version,
        "hunger": 3,
        "notes": "n",
        "ephemeral": {"experienceSpent": 1},
        "disciplineLevels": {"official:presence": 2},
    }
    before = deepcopy(raw)
    migrate_to_current(raw)
    assert raw == before


def test_steps_have_fixed_known_targets():
    assert STEPS[11][0] == "progeny_1.0.1"
    assert STEPS["progeny_1.0.0"][0] == "progeny_1.0.1"
    assert STEPS[PREVIOUS][0] == CURRENT_VERSION
    for source, (target, _) in STEPS.items():
        assert target in STEPS or target == CURRENT_VERSION, source


def test_existing_source_version_is_kept():
    data, _ = migrate_to_current({"version": "progeny_1.0.0", "sourceVersion": "orig"})
    assert data["sourceVersion"] == "orig"


def test_frozen_text_101_matches_ts_copy():
    """The TypeScript migrator reads this JSON; the Python table must never drift from it."""
    path = Path(__file__).resolve().parents[2] / "src" / "lib" / "progeny" / "frozen-text-101.json"
    copy = json.loads(path.read_text(encoding="utf-8"))
    assert copy == _TEXT_DEFAULTS_101
    assert list(copy) == list(_TEXT_DEFAULTS_101)
