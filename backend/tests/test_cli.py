import json

from kindred_progeny.cli import main
from kindred_progeny.version import CURRENT_VERSION


def test_cli_migration_accepts_bom_and_preserves_files(tmp_path, capsys):
    source = tmp_path / "old.json"
    source.write_text('{"version": 11, "name": "Test", "clan": "Hecata"}', encoding="utf-8-sig")
    before = source.read_bytes()
    output = tmp_path / "new.json"
    assert main(["normalize", str(source), "-o", str(output)]) == 0
    doc = json.loads(output.read_text(encoding="utf-8"))
    assert doc["version"] == CURRENT_VERSION
    assert source.read_bytes() == before
    assert main(["validate", str(output)]) == 0
    assert main(["normalize", str(source), "-o", str(source)]) == 1
    assert source.read_bytes() == before
    assert main(["normalize", str(source), "-o", str(output)]) == 1
    assert "error:" in capsys.readouterr().err


def test_cli_errors_are_nonzero_and_do_not_create_output(tmp_path, capsys):
    source = tmp_path / "bad.json"
    output = tmp_path / "output.json"
    for contents in ("{", "[]", '{"version": 99}', '{"version": 11, "hunger": 7}'):
        source.write_text(contents, encoding="utf-8")
        assert main(["normalize", str(source), "-o", str(output)]) == 1
        assert not output.exists()
        assert "error:" in capsys.readouterr().err


def test_cli_can_generate_schema_and_a_valid_template(tmp_path):
    template = tmp_path / "template.json"
    schema = tmp_path / "schema.json"
    assert main(["template", "-o", str(template)]) == 0
    assert main(["validate", str(template)]) == 0
    assert main(["schema", "-o", str(schema)]) == 0
    doc = json.loads(schema.read_text(encoding="utf-8"))
    assert doc["properties"]["version"]["const"] == CURRENT_VERSION
    assert "version" in doc["required"]
    assert doc["additionalProperties"] is True


def test_cli_rejects_nan_and_infinity_like_normalize_and_typescript(tmp_path, capsys):
    source = tmp_path / "nan.json"
    output = tmp_path / "output.json"
    for constant in ("NaN", "Infinity", "-Infinity"):
        # An extra key that validation would otherwise accept, so only parsing can reject it.
        source.write_text(f'{{"version": 11, "name": "T", "extra": {constant}}}', encoding="utf-8")
        for command in (["validate"], ["normalize", "-o", str(output)]):
            assert main([command[0], str(source), *command[1:]]) == 1
            assert not output.exists()
            err = capsys.readouterr().err
            assert err.strip().splitlines()[-1] == f"error: Invalid JSON value: {constant}"


def test_cli_reports_very_deep_json_in_one_line(tmp_path, capsys):
    source = tmp_path / "deep.json"
    depth = 100_000
    for contents in (
        "[" * depth + "]" * depth,
        '{"version": 11, "extra": ' + "[" * depth + "]" * depth + "}",
    ):
        source.write_text(contents, encoding="utf-8")
        assert main(["validate", str(source)]) == 1
        assert capsys.readouterr().err == "error: JSON is nested too deeply\n"
