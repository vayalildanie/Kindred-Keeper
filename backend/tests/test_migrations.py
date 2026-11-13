from copy import deepcopy

import pytest

from kindred_progeny.migrations import STEPS, UnsupportedVersion, migrate_to_current
from kindred_progeny.version import CURRENT_VERSION

LEGACY = [11, "progeny_1.0.0"]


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
    for supported in (*STEPS, CURRENT_VERSION):
        assert str(supported) in message
    assert CURRENT_VERSION in message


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


@pytest.mark.parametrize("version", [*LEGACY, CURRENT_VERSION])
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
