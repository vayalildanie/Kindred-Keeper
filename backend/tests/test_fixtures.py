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
        # Every non-empty line must appear in the error message.
        needles = [ln for ln in error_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
        assert needles, f"{case}: error.txt is empty"
        with pytest.raises(ValueError) as caught:  # ValidationError is a ValueError
            interpret(raw)
        for needle in needles:
            assert needle in str(caught.value), f"{case}: {needle!r} not in {caught.value}"
        assert not (folder / "expected.json").exists()
        assert not (folder / "warnings.json").exists()
        return

    result = interpret(raw)
    document = result.character.model_dump(mode="json")
    warnings = list(result.warnings)
    if UPDATE:
        (folder / "expected.json").write_bytes(dump(document).encode("utf-8"))
        (folder / "warnings.json").write_bytes(dump(warnings).encode("utf-8"))
    for name in ("expected.json", "warnings.json"):
        assert (folder / name).is_file(), f"{case}: success case is missing {name}"
    texts = {
        name: (folder / name).read_bytes().decode("utf-8")
        for name in ("expected.json", "warnings.json")
    }
    expected = json.loads(texts["expected.json"])
    expected_warnings = json.loads(texts["warnings.json"])
    # Exact format: indent 2, no ASCII escaping, one trailing newline.
    assert texts["expected.json"] == dump(expected), f"{case}: expected.json format"
    assert texts["warnings.json"] == dump(expected_warnings), f"{case}: warnings.json format"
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


# Generic words that may be a token of a multi-word original value but identify nobody.
# "that" and "guy" are the tokens of the sire value "That guy". Both are ordinary words, not
# names: "guy" also appears in the unrelated touchstone "This guy I love" (checked by hand, no
# identity). The other entries are function words that could be a token of any phrase.
STOP_WORDS = {"that", "guy", "the", "and", "for", "with", "this", "from"}
EXAMPLE_SOURCE = ROOT / "backend" / "examples" / "complete.progeny.json"


def test_complete_example_is_the_repo_example():
    # This is why complete-example may be exempt from the privacy guard: it is the
    # repo's own demo character (fictional names), not derived from a ../Progeny sample.
    source = json.loads(EXAMPLE_SOURCE.read_bytes().decode("utf-8-sig"))
    assert read_input("complete-example") == source


@pytest.mark.skipif(not SOURCES.is_dir(), reason="../Progeny sample files not present")
def test_no_fixture_contains_original_identity_values():
    # complete-example is exempt (see test_complete_example_is_the_repo_example).
    # Per case, remove only that case's own anonymisation label.
    # README.md is scanned too, after removing the case names it documents (case names such
    # as "v11-mcguffin" are fixed contract labels, not character data).
    texts: list[str] = []
    for path in FIXTURES.rglob("*"):
        if not path.is_file() or "complete-example" in path.parts:
            continue
        text = path.read_bytes().decode("utf-8-sig")
        if path.parent == FIXTURES:
            for case in CASES:
                text = text.replace(case, "")
        else:
            text = text.replace(f"Fixture {path.parent.name}", "")
        texts.append(text)
    fixture_text = "\n".join(texts)
    checked = 0
    for filename in SAMPLE_FILES.values():
        original = json.loads((SOURCES / filename).read_bytes().decode("utf-8-sig"))
        for field in PRIVATE_FIELDS:
            value = original.get(field)
            if not isinstance(value, str) or not value.strip():
                continue
            candidates = {value.strip(), *re.findall(r"\w{3,}", value)}
            for candidate in candidates - STOP_WORDS:
                if candidate.lower() in STOP_WORDS:
                    continue
                checked += 1
                escaped = json.dumps(candidate, ensure_ascii=False)[1:-1]
                pattern = rf"(?<!\w){re.escape(escaped)}(?!\w)"
                assert not re.search(pattern, fixture_text, re.IGNORECASE), (
                    f"{filename}: {field} value or token {candidate!r} leaked into fixtures"
                )
    assert checked > 0


@pytest.mark.skipif(not SOURCES.is_dir(), reason="../Progeny sample files not present")
def test_anonymised_inputs_have_blank_identity_fields():
    for case in SAMPLE_FILES:
        raw = read_input(case)
        assert raw["name"] == f"Fixture {case}"
        for field in ("player", "sire", "chronicle"):
            assert raw[field] == ""
