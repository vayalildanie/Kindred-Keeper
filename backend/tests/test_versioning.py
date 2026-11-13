import json
import re
from pathlib import Path

import pytest
from pydantic import ValidationError

from kindred_progeny.models import Character
from kindred_progeny.version import CURRENT_VERSION, read_current_version

ROOT = Path(__file__).resolve().parents[2]
VERSION_RE = re.compile(r"progeny_\d+\.\d+\.\d+")
ALLOWED = (
    "backend/src/kindred_progeny/migrations.py",
    "src/lib/progeny/migrate.ts",
    "schema/fixtures/",
)


def test_current_version_matches_version_file():
    expected = json.loads((ROOT / "schema" / "version.json").read_text(encoding="utf-8"))["current"]
    assert CURRENT_VERSION == expected
    assert read_current_version() == expected


def test_no_hardcoded_version_strings():
    offenders = []
    scanned = 0
    for base in ("backend/src", "src"):
        for path in (ROOT / base).rglob("*"):
            if path.suffix not in {".py", ".ts", ".tsx"} or not path.is_file():
                continue
            rel = path.relative_to(ROOT).as_posix()
            if any(rel == a or rel.startswith(a) for a in ALLOWED):
                continue
            scanned += 1
            if VERSION_RE.search(path.read_text(encoding="utf-8")):
                offenders.append(rel)
    assert scanned > 0, "guard scanned no files"
    assert offenders == []


def test_document_version_field_tracks_version_file():
    assert Character(version=CURRENT_VERSION).version == CURRENT_VERSION
    for other in ("progeny_0.0.1", "progeny_9.9.9", ""):
        with pytest.raises(ValidationError):
            Character(version=other)
    assert Character.model_json_schema()["properties"]["version"]["const"] == CURRENT_VERSION
