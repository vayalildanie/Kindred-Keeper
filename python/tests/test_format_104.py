"""The version refusals (1.04, 1.05): the Python checker gives the same messages as the app."""
from pathlib import Path

import pytest

from kk_sheet.read import read_sheet

ROOT = Path(__file__).resolve().parents[2] / "schema" / "sheet-fixtures"
NEW_ERRORS = sorted(p.name for p in ROOT.iterdir() if p.is_dir() and p.name in {
    "err-no-version", "err-old-version", "err-prior-version", "err-newer-version",
    "err-missing-discipline", "err-short-form", "err-no-dots",
} and (p / "input.yaml").exists())


@pytest.mark.parametrize("case", NEW_ERRORS)
def test_message(case):
    folder = ROOT / case
    result = read_sheet((folder / "input.yaml").read_bytes().decode("utf-8"))
    expected = (folder / "error.txt").read_text(encoding="utf-8").split("\n", 1)[1].strip()
    assert result["ok"] is False
    assert expected in result["error"]["message"]
