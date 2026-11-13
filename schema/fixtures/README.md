# Shared fixtures

Contract fixtures for `progeny_1.0.2`. Python (`backend/tests/test_fixtures.py`) is the authority; the TypeScript normalizer and browser tests must reproduce these files exactly.

Each case is a directory:

- `input.json`: the file as a user would supply it (read as UTF-8, a BOM is allowed).
- Success cases: `expected.json` (the normalized document, key order as emitted by the interpreter) and `warnings.json` (ordered warning strings).
- Error cases: `error.txt` holds one or more lines; every non-empty line must appear in the error message (a dotted field path, a version, rule text, or a distinguishing detail). No `expected.json` or `warnings.json`.
- `expected.json` and `warnings.json` are exactly `json.dumps(obj, indent=2, ensure_ascii=False) + "
"`; the test checks the text, not just the parsed value.
- Hand-written cases (`legacy-*`, `v100-*`, `predator-*`, `damage-counts`, `zero-capacity`, `err-predator-*`, `err-damage-zero-capacity`) are synthetic and contain no real data.

Rules:

- Warning strings are part of the contract. Changing one changes the fixtures and every consumer.
- Files are committed byte-for-byte (`.gitattributes`: `schema/** -text`). `bom-crlf-input/input.json` deliberately has a UTF-8 BOM and CRLF line endings; no other input does.
- Sample-derived inputs (`sample-*`, `native-v11`, `v11-mcguffin`) are copies of real characters with `name`, `player`, `sire` and `chronicle` replaced. Descriptions are untouched: read them before publishing.
- Regenerate expected files with `UPDATE_FIXTURES=1 uv run pytest tests/test_fixtures.py` from `backend/`, then read the diff before committing.
