"""The current document version, single-sourced from schema/version.json."""

import json
from pathlib import Path

VERSION_FILE = Path(__file__).resolve().parents[3] / "schema" / "version.json"


def read_current_version() -> str:
    return json.loads(VERSION_FILE.read_text(encoding="utf-8"))["current"]


CURRENT_VERSION = read_current_version()
