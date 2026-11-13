"""Shared fixtures: every case under schema/fixtures runs through the interpreter.

UPDATE_FIXTURES=1 rewrites expected.json / warnings.json from the interpreter.
Read the regenerated files before committing them.
"""

import json
import os
import re
from pathlib import Path

import pytest

from kindred_progeny.interpreter import interpret

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "schema" / "fixtures"
SOURCES = ROOT.parent / "Progeny"
PRIVATE_FIELDS = ("name", "player", "sire", "chronicle")
SAMPLE_FILES = {
    "sample-alex": "Alex-progeny.json",
    "sample-blake": "Blake-progeny.json",
    "sample-jay": "Jay-progeny.json",
    "sample-marsh": "Marsh-progeny.json",
    "sample-rain": "Rain-progeny.json",
    "sample-sam": "Sam-progeny.json",
    "sample-terry": "Terry-progeny.json",
    "v11-mcguffin": "progeny_McGuffin Jones.json",
    "native-v11": "progeny_tester.json",
}
CASES = sorted(p.name for p in FIXTURES.iterdir() if p.is_dir()) if FIXTURES.is_dir() else []
UPDATE = os.environ.get("UPDATE_FIXTURES") == "1"


def dump(obj: object) -> str:
    return json.dumps(obj, indent=2, ensure_ascii=False) + "\n"


def read_input(case: str) -> object:
    text = (FIXTURES / case / "input.json").read_bytes().decode("utf-8-sig")
    return json.loads(text)


def test_fixture_cases_exist():
    assert len(CASES) >= 23, f"expected the full fixture set, found {len(CASES)}"
    assert (FIXTURES / "README.md").is_file()


@pytest.mark.parametrize("case", CASES)
def test_case(case: str):
    folder = FIXTURES / case
    raw = read_input(case)
    error_file = folder / "error.txt"
    if error_file.exists():
        needle = error_file.read_text(encoding="utf-8").strip()
        assert needle
        with pytest.raises(ValueError) as caught:  # ValidationError is a ValueError
            interpret(raw)
        assert needle in str(caught.value)
        assert not (folder / "expected.json").exists()
        return

    result = interpret(raw)
    document = result.character.model_dump(mode="json")
    warnings = list(result.warnings)
    if UPDATE:
        (folder / "expected.json").write_bytes(dump(document).encode("utf-8"))
        (folder / "warnings.json").write_bytes(dump(warnings).encode("utf-8"))
    expected = json.loads((folder / "expected.json").read_text(encoding="utf-8"))
    expected_warnings = json.loads((folder / "warnings.json").read_text(encoding="utf-8"))
    assert document == expected
    assert warnings == expected_warnings
    # Idempotent round trip: the normalized document normalizes to itself.
    again = interpret(expected)
    assert again.character.model_dump(mode="json") == expected


def test_input_encoding_features_only_in_bom_crlf_case():
    for case in CASES:
        data = (FIXTURES / case / "input.json").read_bytes()
        if case == "bom-crlf-input":
            assert data.startswith(b"\xef\xbb\xbf")
            assert b"\r\n" in data
        else:
            assert not data.startswith(b"\xef\xbb\xbf"), case
            assert b"\r\n" not in data, case


@pytest.mark.skipif(not SOURCES.is_dir(), reason="../Progeny sample files not present")
def test_no_fixture_contains_original_identity_values():
    # complete-example is the repo's own demo character, not derived from a sample file;
    # its fictional names may coincide with a sample's name, so it is excluded here.
    fixture_text = "\n".join(
        p.read_bytes().decode("utf-8-sig")
        for p in FIXTURES.rglob("*")
        if p.is_file() and "complete-example" not in p.parts
    )
    checked = 0
    for filename in SAMPLE_FILES.values():
        original = json.loads((SOURCES / filename).read_bytes().decode("utf-8-sig"))
        for field in PRIVATE_FIELDS:
            value = original.get(field)
            if not isinstance(value, str) or not value.strip():
                continue
            checked += 1
            escaped = json.dumps(value, ensure_ascii=False)[1:-1]
            pattern = rf"(?<![\w]){re.escape(escaped)}(?![\w])"
            assert not re.search(pattern, fixture_text), (
                f"{filename}: {field} value leaked into fixtures"
            )
    assert checked > 0


@pytest.mark.skipif(not SOURCES.is_dir(), reason="../Progeny sample files not present")
def test_anonymised_inputs_have_blank_identity_fields():
    for case in SAMPLE_FILES:
        raw = read_input(case)
        assert raw["name"] == f"Fixture {case}"
        for field in ("player", "sire", "chronicle"):
            assert raw[field] == ""
