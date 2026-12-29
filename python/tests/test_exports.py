"""Files the app exported after edits and commands read the same here (written by scripts/sheet-exports.ts)."""
import json
from pathlib import Path

import pytest

from kk_sheet.read import read_sheet

ROOT = Path(__file__).resolve().parents[2] / "schema" / "sheet-exports"
CASES = sorted(p.name for p in ROOT.iterdir() if p.is_dir())


def test_all_cases_present():
    assert len(CASES) == 4


@pytest.mark.parametrize("case", CASES)
def test_export(case):
    folder = ROOT / case
    result = read_sheet((folder / "input.yaml").read_bytes().decode("utf-8"))
    assert result["ok"] is True, result.get("error")
    assert result["sheet"] == json.loads((folder / "expected.json").read_text(encoding="utf-8"))
