"""Small CLI: validate/normalize a file, create a template, or emit JSON Schema."""

import argparse
import json
import sys
from pathlib import Path
from typing import NoReturn

from pydantic import ValidationError

from .interpreter import interpret
from .models import Character
from .version import CURRENT_VERSION


def _reject_constant(name: str) -> NoReturn:
    """NaN and Infinity are not JSON; the TypeScript reader rejects them too."""
    raise ValueError(f"Invalid JSON value: {name}")


def main(argv: list[str] | None = None) -> int:
    # Windows consoles default to a legacy code page; character text and "→" need UTF-8.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for command in ("normalize", "validate"):
        sub = commands.add_parser(command)
        sub.add_argument("input", type=Path)
        if command == "normalize":
            sub.add_argument("-o", "--output", type=Path)
    for command in ("template", "schema"):
        sub = commands.add_parser(command)
        sub.add_argument("-o", "--output", type=Path)
        sub.add_argument("--force", action="store_true", help="overwrite an existing output file")
    args = parser.parse_args(argv)
    try:
        if args.command in {"validate", "normalize"}:
            source = args.input.read_text(encoding="utf-8-sig")
            raw = json.loads(source, parse_constant=_reject_constant)
            result = interpret(raw)
            for warning in result.warnings:
                print(f"warning: {warning}", file=sys.stderr)
            if args.command == "validate":
                print(f"Valid: {args.input} → {CURRENT_VERSION}")
                return 0
            payload = result.character.model_dump(mode="json")
        elif args.command == "schema":
            payload = Character.model_json_schema()
        else:
            payload = Character(version=CURRENT_VERSION).model_dump(mode="json")
        text = json.dumps(payload, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
        if args.output:
            # Never overwrite the input, or an existing output, by accident.
            mode = "w" if getattr(args, "force", False) else "x"
            with args.output.open(mode, encoding="utf-8", newline="\n") as output:
                output.write(text)
        else:
            print(text, end="")
        return 0
    except RecursionError:
        print("error: JSON is nested too deeply", file=sys.stderr)
        return 1
    except (OSError, UnicodeError, ValueError, ValidationError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
