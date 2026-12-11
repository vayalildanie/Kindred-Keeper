"""Runs every shared YAML fixture through the Python checker."""
import json
from pathlib import Path

import pytest

from kk_sheet.read import read_sheet

ROOT = Path(__file__).resolve().parents[2] / "schema" / "sheet-fixtures"
CASES = sorted(p.name for p in ROOT.iterdir() if p.is_dir())


def test_all_cases_present():
    assert len(CASES) == 25


@pytest.mark.parametrize("case", CASES)
def test_fixture(case):
    folder = ROOT / case
    text = (folder / "input.yaml").read_bytes().decode("utf-8")
    result = read_sheet(text)
    error = folder / "error.txt"
    if error.exists():
        first = error.read_text(encoding="utf-8").split("\n")[0]
        assert result["ok"] is False
        expected_line = None if first == "line: null" else int(first.removeprefix("line: "))
        assert result["error"]["line"] == expected_line
        return
    assert result["ok"] is True, result.get("error")
    assert result["sheet"] == json.loads((folder / "expected.json").read_text(encoding="utf-8"))
    got = [{"code": w["code"], "path": w["path"], "line": w["line"]} for w in result["warnings"]]
    assert got == json.loads((folder / "warnings.json").read_text(encoding="utf-8"))
