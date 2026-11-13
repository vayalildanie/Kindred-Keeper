import json
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import ValidationError

from kindred_progeny.cli import main
from kindred_progeny.interpreter import interpret
from kindred_progeny.migrations import STEPS, migrate_to_current
from kindred_progeny.models import Character
from kindred_progeny.version import CURRENT_VERSION

SCHEMA = Path(__file__).resolve().parents[2] / "schema"


def test_current_version_is_102():
    assert CURRENT_VERSION == "progeny_1.0.2"


def test_chain_reaches_current_from_every_older_version():
    assert "progeny_1.0.1" in STEPS
    for source in STEPS:
        data, _ = migrate_to_current({"version": source})
        assert data["version"] == CURRENT_VERSION
        assert data["sourceVersion"] == source


def test_101_text_defaults_are_dropped_overrides_kept():
    data, _ = migrate_to_current(
        {
            "version": "progeny_1.0.1",
            "text": {
                "tabs.core": "Core",
                "notes": "Notes",
                "attributes.strength": "Strength",
                "core.attributes": "Traits",
                "shared.footer": "Custom key",
                "powers.reminder": "",
            },
        }
    )
    assert data["text"] == {
        "core.attributes": "Traits",
        "shared.footer": "Custom key",
        "powers.reminder": "",
    }


def test_101_without_text_or_with_odd_text_still_migrates():
    data, _ = migrate_to_current({"version": "progeny_1.0.1"})
    assert "text" not in data
    data, _ = migrate_to_current({"version": "progeny_1.0.1", "text": "bad"})
    assert data["text"] == "bad"
    with pytest.raises(ValidationError):
        interpret({"version": "progeny_1.0.1", "text": "bad"})


def test_text_is_override_only_and_defaults_are_not_filled():
    assert Character(version=CURRENT_VERSION).text == {}
    doc = interpret({"version": CURRENT_VERSION, "text": {"notes": "Mine"}}).character
    assert doc.text == {"notes": "Mine"}


def test_capacities_stay_none_and_helpers_compute():
    doc = interpret({"version": CURRENT_VERSION, "attributes": {"stamina": 3}}).character
    assert doc.maxHealth is None
    assert doc.willpower is None
    assert doc.health_capacity() == 6
    assert doc.willpower_capacity() == 2
    dumped = doc.model_dump(mode="json")
    assert dumped["maxHealth"] is None
    assert dumped["willpower"] is None
    zero = interpret({"version": CURRENT_VERSION, "maxHealth": 0, "willpower": 0}).character
    assert (zero.maxHealth, zero.willpower) == (0, 0)
    assert (zero.health_capacity(), zero.willpower_capacity()) == (0, 0)


def test_damage_is_validated_against_effective_capacity():
    ok = {"version": CURRENT_VERSION, "ephemeral": {"superficialDamage": 4}}
    assert interpret(ok).character.maxHealth is None
    with pytest.raises(ValidationError):
        interpret({"version": CURRENT_VERSION, "ephemeral": {"superficialDamage": 5}})
    with pytest.raises(ValidationError):
        interpret({"version": CURRENT_VERSION, "ephemeral": {"superficialWillpowerDamage": 3}})
    with pytest.raises(ValidationError):
        interpret(
            {"version": CURRENT_VERSION, "maxHealth": 0, "ephemeral": {"aggravatedDamage": 1}}
        )


def test_xp_available_not_emitted_but_validated():
    doc = interpret(
        {"version": CURRENT_VERSION, "advance": {"xpTotal": 10, "xpSpent": 4, "xpAvailable": 6}}
    ).character
    assert "xpAvailable" not in doc.model_dump(mode="json")["advance"]
    assert "xpAvailable" not in json.loads(doc.model_dump_json())["advance"]
    assert "xpAvailable" not in Character(version=CURRENT_VERSION).model_dump()["advance"]
    with pytest.raises(ValidationError):
        interpret({"version": CURRENT_VERSION, "advance": {"xpTotal": 3, "xpAvailable": 99}})


def test_group_headings_round_trip():
    raw = {
        "version": CURRENT_VERSION,
        "powers": {"notes": "n", "groupHeadings": {"auspex": "Sight", "custom": "Mine"}},
    }
    doc = interpret(raw).character.model_dump(mode="json")
    assert doc["powers"]["groupHeadings"] == {"auspex": "Sight", "custom": "Mine"}
    assert interpret(doc).character.model_dump(mode="json") == doc
    assert Character(version=CURRENT_VERSION).powers.groupHeadings == {}
    with pytest.raises(ValidationError):
        interpret({"version": CURRENT_VERSION, "powers": {"groupHeadings": {"a": 1}}})


def _with_predator(field, value, name=None):
    doc = {"version": CURRENT_VERSION}
    if name is not None:
        doc["predatorType"] = {"name": name}
    if field == "predator":
        doc["predator"] = value
    else:
        doc["advance"] = {"predatorType": value}
    return doc


PREDATOR_FIELDS = ["predator", "advance.predatorType"]


@pytest.mark.parametrize("field", PREDATOR_FIELDS)
@pytest.mark.parametrize("name", [None, ""])
def test_predator_moves_into_name_with_warning_when_name_absent_or_empty(field, name):
    result = interpret(_with_predator(field, "Farmer", name))
    doc = result.character.model_dump(mode="json")
    assert doc["predatorType"]["name"] == "Farmer"
    assert "predator" not in doc
    assert "predatorType" not in doc["advance"]
    assert any(field in w and "predatorType.name" in w for w in result.warnings)


@pytest.mark.parametrize("field", PREDATOR_FIELDS)
def test_equal_predator_duplicate_is_dropped_silently(field):
    result = interpret(_with_predator(field, "Farmer", "Farmer"))
    doc = result.character.model_dump(mode="json")
    assert doc["predatorType"]["name"] == "Farmer"
    assert "predator" not in doc
    assert "predatorType" not in doc["advance"]
    assert not any("predator" in w for w in result.warnings)


@pytest.mark.parametrize("field", PREDATOR_FIELDS)
def test_different_non_empty_predator_is_a_conflict_naming_the_field(field):
    with pytest.raises(ValueError, match=f"{field} conflicts with predatorType.name"):
        interpret(_with_predator(field, "Alleycat", "Farmer"))


def test_predator_input_is_not_mutated():
    raw = _with_predator("predator", "Farmer")
    before = deepcopy(raw)
    interpret(raw)
    assert raw == before


@pytest.mark.parametrize("version", [11, "progeny_1.0.0"])
def test_legacy_paths_run_the_101_text_drop(version):
    raw = {
        "version": version,
        "text": {"tabs.core": "Core", "core.attributes": "Traits"},
    }
    data, _ = migrate_to_current(raw)
    assert data["text"] == {"core.attributes": "Traits"}
    assert interpret(raw).character.text == {"core.attributes": "Traits"}


def test_schema_title_is_progeny_document():
    assert Character.model_json_schema()["title"] == "ProgenyDocument"


def test_cli_schema_and_template_need_force_to_overwrite(tmp_path):
    for command in ("schema", "template"):
        out = tmp_path / f"{command}.json"
        assert main([command, "-o", str(out)]) == 0
        assert main([command, "-o", str(out)]) == 1
        assert main([command, "--force", "-o", str(out)]) == 0


def test_committed_schema_is_fresh():
    committed = json.loads((SCHEMA / "progeny.schema.json").read_text(encoding="utf-8"))
    assert committed == Character.model_json_schema()


def test_default_copy_file_holds_the_ui_defaults():
    copy = json.loads((SCHEMA / "copy.json").read_text(encoding="utf-8"))
    assert copy["tabs.core"] == "Core"
    assert copy["notes"] == "Notes"
    assert copy["attributes.strength"] == "Strength"
    assert copy["skills.animal ken"] == "Animal Ken"
    assert all(isinstance(v, str) for v in copy.values())
