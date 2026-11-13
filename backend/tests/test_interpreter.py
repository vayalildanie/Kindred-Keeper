import json
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import ValidationError

from kindred_progeny import interpret
from kindred_progeny.defaults import ATTRIBUTES, CLANS, SKILLS
from kindred_progeny.version import CURRENT_VERSION

EXAMPLE = Path(__file__).parents[1] / "examples" / "complete.progeny.json"


def test_complete_document_round_trip_is_lossless_and_does_not_mutate_input():
    raw = json.loads(EXAMPLE.read_text(encoding="utf-8"))
    original = deepcopy(raw)
    result = interpret(raw)
    assert raw == original
    doc = result.character.model_dump(mode="json")
    assert interpret(doc).character.model_dump(mode="json") == doc
    assert doc["maxHealth"] is None
    assert doc["willpower"] is None
    assert result.character.health_capacity() == 6
    assert result.character.willpower_capacity() == 6
    assert "xpAvailable" not in doc["advance"]
    assert doc["theme"] == "clan-hecata"
    assert doc["flaws"][0]["level"] == 2
    assert doc["merits"][0]["levelDescriptions"]["2"] == "A private floor"
    assert doc["touchstones"][0] == raw["touchstones"][0]
    assert doc["convictions"] == raw["convictions"]
    assert doc["ceremonies"][0]["prerequisitePowers"] == ["Echo Reader"]
    assert doc["customCampaignData"] == raw["customCampaignData"]
    for section in ("story", "combat", "powers"):
        assert doc[section] == raw[section]
    for key, value in raw["text"].items():
        assert doc["text"][key] == value


def test_sparse_legacy_template_defaults_and_explicit_overrides():
    character = interpret(
        {
            "version": "progeny_1.0.0",
            "name": "Template",
            "generation": "Fledgling",
            "maxHealth": 8,
            "willpower": 8,
            "hunger": 3,
            "bloodPotency": 0,
            "humanity": 0,
        }
    ).character
    assert character.sourceVersion == "progeny_1.0.0"
    assert character.generation == "Fledgling"
    assert character.attributes == dict.fromkeys(ATTRIBUTES, 1)
    assert character.skills == dict.fromkeys(SKILLS, 0)
    assert (character.maxHealth, character.willpower) == (8, 8)
    assert character.ephemeral.hunger == 3
    assert character.bloodPotency == character.humanity == 0


def test_native_v11_maps_state_xp_and_preserves_upstream_custom_data():
    raw = {
        "version": 11,
        "characterVersion": 46,
        "generation": 13,
        "clan": "Hecata",
        "experience": 35,
        "notes": "Keep this note",
        "ephemeral": {"hunger": 0, "experienceSpent": 5, "superficialDamage": 2},
        "disciplineLevels": {"official:fortitude": 4},
        "disciplines": [{"name": "A power", "discipline": "fortitude", "level": 1}],
        "customText": {"meritFlaws": {"Haven": "Private cellar"}},
        "predatorType": {"name": "Farmer", "pickedSpecialties": [{"skill": "animal ken"}]},
    }
    doc = interpret(raw).character.model_dump(mode="json")
    assert doc["sourceVersion"] == 11
    assert doc["generation"] == 13
    assert doc["advance"]["xpTotal"] == 35
    assert doc["advance"]["xpSpent"] == 5
    assert "xpAvailable" not in doc["advance"]
    assert doc["advance"]["notes"] == "Keep this note"
    assert doc["ephemeral"]["hunger"] == 0
    assert doc["ephemeral"]["superficialDamage"] == 2
    assert "experienceSpent" not in doc["ephemeral"]
    assert doc["disciplineLevels"] == {"fortitude": 4}
    assert doc["characterVersion"] == 46
    assert doc["customText"] == raw["customText"]
    assert doc["predatorType"]["pickedSpecialties"] == raw["predatorType"]["pickedSpecialties"]


def test_discipline_fallback_uses_highest_level_not_power_count():
    result = interpret(
        {
            "version": CURRENT_VERSION,
            "disciplines": [{"name": "Custom power", "discipline": "augry", "level": 4}],
        }
    )
    assert result.character.disciplineLevels == {"augry": 4}
    assert any("inferred 4" in warning for warning in result.warnings)


@pytest.mark.parametrize("clan", CLANS)
def test_all_clan_theme_ids_match_existing_css(clan):
    character = interpret({"version": CURRENT_VERSION, "clan": clan.replace("-", " ")}).character
    assert character.theme == f"clan-{clan}"


def test_clan_alias_and_manual_theme_override():
    ministry = interpret({"version": CURRENT_VERSION, "clan": "The Ministry"}).character
    assert ministry.theme == "clan-ministry"
    doc = interpret({"version": CURRENT_VERSION, "clan": "Ventrue", "theme": "gothic"}).character
    assert doc.theme == "gothic"


def test_missing_clan_is_not_guessed_from_description():
    result = interpret({"version": CURRENT_VERSION, "description": "This is a Brujah."})
    assert result.character.clan == ""
    assert result.character.theme == "noir"
    assert any("clan: missing" in warning for warning in result.warnings)


def test_zero_and_empty_values_do_not_become_defaults():
    doc = interpret(
        {
            "version": CURRENT_VERSION,
            "maxHealth": 0,
            "willpower": 0,
            "subtitle": "",
            "bane": "",
            "compulsion": "Custom text",
            "text": {"powers.reminder": ""},
            "disciplines": [{"name": "Silent", "cost": ""}],
        }
    ).character
    assert doc.maxHealth == doc.willpower == 0
    assert doc.subtitle == doc.bane.text == doc.disciplines[0].cost == ""
    assert doc.compulsion.text == "Custom text"
    assert doc.text["powers.reminder"] == ""


@pytest.mark.parametrize(
    "raw",
    [
        [],
        None,
        {},
        {"version": True},
        {"version": 11.0},
        {"version": 12},
        {"version": "progeny_9.9.9"},
        {"version": "11"},
    ],
)
def test_unsupported_versions_and_non_objects_fail(raw):
    with pytest.raises(ValueError):
        interpret(raw)


@pytest.mark.parametrize(
    "fields",
    [
        {"attributes": {"strength": -1}},
        {"skills": {"brawl": 6}},
        {"attributes": {"stamina": "3"}},
        {"attributes": {"resolve": True}},
        {"bloodPotency": 11},
        {"humanity": -1},
        {"maxHealth": 101},
        {"generation": True},
        {"ephemeral": {"hunger": 6}},
        {"ephemeral": {"aggravatedDamage": 5}},
        {"ephemeral": {"aggravatedWillpowerDamage": 3}},
        {"ephemeral": {"humanityStains": 4}},
        {"advance": {"xpTotal": 3, "xpSpent": 4}},
        {"advance": {"xpTotal": 3, "xpAvailable": 99}},
        {"theme": "clan-unknown"},
        {"disciplines": "not a list"},
        {"merits": [{"name": "Haven", "level": 6}]},
        {"story": {"relationships": [{"note": 99}]}},
        {"text": {"notes": 3}},
    ],
)
def test_invalid_data_fails_instead_of_silent_coercion_or_clamping(fields):
    with pytest.raises(ValidationError):
        interpret({"version": CURRENT_VERSION, **fields})


@pytest.mark.parametrize(
    "fields",
    [
        {"hunger": 1, "ephemeral": {"hunger": 2}},
        {"experience": 10, "advance": {"xpTotal": 11}},
        {"disciplineLevels": {"official:fortitude": 1, "fortitude": 2}},
    ],
)
def test_conflicting_duplicate_sources_are_reported(fields):
    with pytest.raises(ValueError, match="Conflicting"):
        interpret({"version": 11, **fields})


def test_dynamic_lists_are_not_truncated_to_blank_sheet_slot_counts():
    doc = interpret(
        {
            "version": CURRENT_VERSION,
            "merits": [{"name": f"Merit {i}", "level": 1} for i in range(9)],
            "convictions": [str(i) for i in range(8)],
            "story": {"relationships": [{"name": str(i)} for i in range(10)]},
        }
    ).character
    assert len(doc.merits) == 9
    assert len(doc.convictions) == 8
    assert len(doc.story.relationships) == 10
