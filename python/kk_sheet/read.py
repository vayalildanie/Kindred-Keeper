"""Python checker for KindredKeeper YAML characters.

Mirrors the reading and validation of src/lib/sheet/read*.ts (no editor).
The result uses the same camelCase keys as the TypeScript Sheet, so it can be
compared directly with schema/sheet-fixtures/*/expected.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from ruamel.yaml import YAML
from ruamel.yaml.comments import CommentedMap, CommentedSeq
from ruamel.yaml.error import MarkedYAMLError

RULES = json.loads((Path(__file__).resolve().parents[2] / "src" / "lib" / "sheet" / "data" / "rules.json").read_text(encoding="utf-8"))
FORMAT = json.loads((Path(__file__).resolve().parents[2] / "src" / "lib" / "sheet" / "data" / "format.json").read_text(encoding="utf-8"))


def parse_version(raw: str) -> tuple[int, int] | None:
    """"1.04", "1.4", quoted "1.04" give (1, 4); anything else gives None. Read as text so 1.10 stays 1.10."""
    m = re.match(r"""^(["']?)(\d+)\.(\d+)\1$""", raw.strip())
    return (int(m.group(2)), int(m.group(3))) if m else None


def version_status(text_: str) -> dict:
    """The top-level sheet: line and whether this app opens it (same rules as src/lib/sheet/version.ts)."""
    lines = (text_[1:] if text_.startswith("\ufeff") else text_).split("\n")
    key = re.compile(r"^sheet\s*:", re.I)  # as forgiving as every other key
    i = next((n for n, l in enumerate(lines) if key.match(l)), None)
    if i is None:
        return {"status": "missing", "raw": None, "line": None}
    raw = re.sub(r"\s#.*$", "", key.sub("", lines[i], count=1).rstrip()).strip()
    line = i + 1
    if re.match(r"^kindredkeeper/\d+$", raw, re.I):
        return {"status": "old", "raw": raw, "line": line}
    v = parse_version(raw)
    if v is None:
        return {"status": "invalid", "raw": raw, "line": line}
    if v < parse_version(FORMAT["min"]):
        return {"status": "old", "raw": raw, "line": line}
    if v > parse_version(FORMAT["app"]):
        return {"status": "newer", "raw": raw, "line": line}
    return {"status": "ok", "raw": raw, "line": line}


def version_error(text_: str) -> dict | None:
    st = version_status(text_)
    if st["status"] == "ok":
        return None
    if st["status"] == "old" and st["raw"] is not None and parse_version(st["raw"]) is not None:
        return {"message": f"This file is `sheet: {st['raw']}`; this version of KindredKeeper opens `sheet: {FORMAT['app']}`.", "line": st["line"]}
    if st["status"] == "old":
        return {"message": "This file is from an older KindredKeeper and doesn't open any more. Copy your character into the new template.", "line": st["line"]}
    if st["status"] == "newer":
        return {"message": f"This file is for KindredKeeper {st['raw']}, newer than this app ({FORMAT['app']}). Reload the app to update, then try again.", "line": st["line"]}
    return {"message": f"The file needs a first line saying which version it's for: sheet: {FORMAT['app']}. Start from the template.", "line": st["line"]}

ATTRIBUTES = ["strength", "dexterity", "stamina", "charisma", "manipulation", "composure", "intelligence", "wits", "resolve"]
SKILLS = [
    "athletics", "brawl", "craft", "drive", "firearms", "larceny", "melee", "stealth", "survival",
    "animal_ken", "etiquette", "insight", "intimidation", "leadership", "performance", "persuasion", "streetwise", "subterfuge",
    "academics", "awareness", "finance", "investigation", "medicine", "occult", "politics", "science", "technology",
]
DISCIPLINES = [
    "animalism", "auspex", "blood_sorcery", "celerity", "dominate", "fortitude",
    "obfuscate", "oblivion", "potence", "presence", "protean", "thin_blood_alchemy",
]
KNOWN_SECTIONS = [
    "sheet", "name", "clan", "predator_type", "generation", "blood_potency", "sire", "concept", "ambition", "desire",
    "attributes", "skills", "specialties", "disciplines", "merits", "backgrounds", "loresheets", "flaws", "convictions", "notes", "tracking", "receipts",
]
MAP_SECTIONS = ["attributes", "skills", "specialties", "disciplines", "merits", "backgrounds", "loresheets", "flaws", "tracking"]
FOLDED_SECTIONS = ["attributes", "skills", "specialties", "disciplines", "tracking"]
CLAN_LABELS = {
    "banu_haqim": "Banu Haqim", "brujah": "Brujah", "gangrel": "Gangrel", "hecata": "Hecata",
    "lasombra": "Lasombra", "malkavian": "Malkavian", "ministry": "The Ministry", "nosferatu": "Nosferatu",
    "ravnos": "Ravnos", "salubri": "Salubri", "toreador": "Toreador", "tremere": "Tremere",
    "tzimisce": "Tzimisce", "ventrue": "Ventrue", "caitiff": "Caitiff", "thin_blood": "Thin-blood",
}
CLAN_ALIASES = {"the_ministry": "ministry", "followers_of_set": "ministry", "thinblood": "thin_blood"}
ADVANTAGE_DOTS_MAX = RULES["advantageDotsMax"]
SOURCES = ("predator", "clan_curse", "thin_blood", "play")
OWN_LIST = {"rituals": "blood_sorcery", "ceremonies": "oblivion", "formulae": "thin_blood_alchemy"}
ID_PATTERN = re.compile(r"^kk-[0-9a-f]{6}$")


def canonical_key(s: Any) -> str:
    return re.sub(r"[\s_-]+", "_", str(s).strip().lower())


def resolve_clan(s: str) -> dict:
    k = canonical_key(s)
    key = CLAN_ALIASES.get(k, k)
    label = CLAN_LABELS.get(key)
    if label is None:
        return {"label": s.strip(), "key": None, "kind": "custom"}
    kind = "caitiff" if key == "caitiff" else "thin-blood" if key == "thin_blood" else "clan"
    return {"label": label, "key": key, "kind": kind}


class Where:
    """Line lookup for a value or key inside a parent map or list (1-based)."""

    def __init__(self, parent: Any = None, key: Any = None, is_key: bool = False):
        self.parent, self.key, self.is_key = parent, key, is_key

    def line(self) -> int | None:
        p = self.parent
        try:
            if isinstance(p, CommentedMap):
                return (p.lc.key(self.key) if self.is_key else p.lc.value(self.key))[0] + 1
            if isinstance(p, CommentedSeq):
                return p.lc.item(self.key)[0] + 1
        except (KeyError, IndexError, TypeError):
            return None
        return None


NOWHERE = Where()


class Reader:
    def __init__(self) -> None:
        self.warnings: list[dict] = []

    def warn(self, code: str, path: list, where: Where, message: str) -> None:
        self.warnings.append({"code": code, "path": path, "line": where.line(), "message": message})

    # -- numbers ------------------------------------------------------------
    @staticmethod
    def _parse(v: Any) -> tuple[str, int]:
        if v is None or (isinstance(v, str) and v.strip() == ""):
            return "blank", 0
        if isinstance(v, bool):
            return "bad", 0
        if isinstance(v, int):
            return "ok", int(v)
        if isinstance(v, str) and re.fullmatch(r"\s*-?\d+\s*", v):
            return "ok", int(v)
        return "bad", 0

    def dot(self, v: Any, fallback: int, lo: int, hi: int, path: list, where: Where) -> int:
        kind, n = self._parse(v)
        if kind == "blank":
            return fallback
        if kind == "bad":
            self.warn("bad-number", path, where, f"{'.'.join(map(str, path))} should be a whole number")
            return fallback
        if n < lo or n > hi:
            c = min(hi, max(lo, n))
            self.warn("out-of-range", path, where, f"{'.'.join(map(str, path))} should be {lo}-{hi}")
            return c
        return n

    def opt_int(self, v: Any, lo: int, hi: int, path: list, where: Where) -> int | None:
        kind, n = self._parse(v)
        if kind == "blank":
            return None
        if kind == "bad":
            self.warn("bad-number", path, where, "should be a whole number")
            return None
        return self.dot(v, n, lo, hi, path, where)


def find(m: Any, key: str) -> tuple[Any, Any] | None:
    """(actual key, value) of the map entry matching `key` ignoring case and spaces."""
    if not isinstance(m, dict):
        return None
    want = canonical_key(key)
    for k, v in m.items():
        if canonical_key(k) == want:
            return k, v
    return None


def get(m: Any, key: str) -> Any:
    hit = find(m, key)
    return hit[1] if hit else None


def at(m: Any, key: str, is_key: bool = False) -> Where:
    hit = find(m, key)
    return Where(m, hit[0], is_key) if hit else NOWHERE


def text(v: Any) -> str | None:
    if v is None or isinstance(v, (dict, list)):
        return None
    if isinstance(v, bool):
        s = "true" if v else "false"
    else:
        s = str(v).strip()
    return s or None


def text_list(v: Any) -> list[str]:
    if isinstance(v, list):
        return [t for t in (text(i) for i in v) if t is not None]
    one = text(v)
    return [] if one is None else [one]


def plain(v: Any) -> Any:
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [plain(x) for x in v]
    if isinstance(v, bool) or v is None:
        return v
    if isinstance(v, int):
        return int(v)
    if isinstance(v, float):
        return float(v)
    return str(v)


def canonical_duplicate(root: dict) -> int | None | bool:
    maps: list[Any] = [root]
    for s in FOLDED_SECTIONS:
        v = get(root, s)
        maps.append(v)
        if s == "tracking" and isinstance(v, dict):
            maps.extend(v.values())
    for m in maps:
        if not isinstance(m, dict):
            continue
        seen: set[str] = set()
        for k in m:
            c = canonical_key(k)
            if c in seen:
                return Where(m, k, True).line()
            seen.add(c)
    return False


def _yaml_error(e: MarkedYAMLError) -> dict:
    mark = e.problem_mark or e.context_mark
    line = mark.line + 1 if mark else None
    return {"ok": False, "error": {"message": f"This file isn't valid YAML (line {line}): {e.problem}", "line": line}}


def read_sheet(source: str) -> dict:
    if source.startswith("﻿"):
        source = source[1:]
    y = YAML(typ="rt")
    y.version = (1, 2)
    y.allow_duplicate_keys = False
    try:
        root = y.load(source)
    except MarkedYAMLError as e:
        return _yaml_error(e)

    if not isinstance(root, dict):
        return {"ok": False, "error": {"message": "The file needs a name: line", "line": None}}
    dup = canonical_duplicate(root)
    if dup is not False:
        return {"ok": False, "error": {"message": "A key appears twice", "line": dup}}
    version = version_error(source)
    if version is not None:
        return {"ok": False, "error": version}

    def required(key: str) -> tuple[str | None, int | None]:
        hit = find(root, key)
        return (text(hit[1]) if hit else None), (Where(root, hit[0], True).line() if hit else None)

    name, name_line = required("name")
    if name is None:
        return {"ok": False, "error": {"message": "The file needs a name: line", "line": name_line}}
    clan_text, clan_line = required("clan")
    if clan_text is None:
        return {"ok": False, "error": {"message": "The file needs a clan: line", "line": clan_line}}
    disc_error = _disciplines_error(root)
    if disc_error is not None:
        return {"ok": False, "error": disc_error}

    r = Reader()
    clan = resolve_clan(clan_text)
    if clan["kind"] == "custom":
        r.warn("unknown-clan", ["clan"], at(root, "clan"), "unknown clan")

    sheet: dict = {"name": name, "clan": clan}
    extras: list[dict] = []
    _traits(r, root, sheet, extras)
    for key in MAP_SECTIONS:
        hit = find(root, key)
        if hit is None or hit[1] is None or isinstance(hit[1], dict):
            continue
        r.warn("not-a-section", [key], Where(root, hit[0]), "should be name: value lines")
        extras.append({"key": str(hit[0]), "value": plain(hit[1])})
    sheet["disciplines"] = _disciplines(r, get(root, "disciplines"), clan, find_predator(sheet["predatorType"]))
    for s in ("merits", "backgrounds", "loresheets", "flaws"):
        sheet[s] = _advantages(r, get(root, s), s)
    sheet["convictions"] = _convictions(r, root)
    if clan["kind"] == "thin-blood":
        _check_thin_blood(r, sheet)
    sheet["tracking"] = _tracking(r, get(root, "tracking"), sheet["attributes"])
    sheet["receipts"] = _receipts(r, root)
    notes_hit = find(root, "notes")
    if notes_hit is None or notes_hit[1] is None:
        sheet["notes"] = ""
    elif isinstance(notes_hit[1], (dict, list)):
        sheet["notes"] = None
        extras.append({"key": str(notes_hit[0]), "value": plain(notes_hit[1])})
    else:
        v = notes_hit[1]
        sheet["notes"] = "true" if v is True else "false" if v is False else str(v)
    for k, v in root.items():
        if canonical_key(k) not in KNOWN_SECTIONS:
            extras.append({"key": str(k), "value": plain(v)})
    sheet["extras"] = extras
    return {"ok": True, "sheet": sheet, "warnings": r.warnings}


def _predators() -> list[dict]:
    path = Path(__file__).resolve().parents[2] / "docs" / "predator-types.yaml"
    return YAML(typ="safe").load(path.read_text(encoding="utf-8"))["predator_types"]


PREDATORS = {p["name"].lower(): p for p in _predators()}


def find_predator(name: str | None) -> dict | None:
    return PREDATORS.get(name.strip().lower()) if name else None


def _split(entry: str) -> tuple[str, str | None]:
    """"Blood Sorcery (Tremere or Banu Haqim only)": its name, and the text in brackets."""
    m = re.match(r"^([^()]+?)\s*(?:\(([^()]*)\))?$", entry.strip())
    return (m.group(1), m.group(2)) if m else (entry.strip(), None)


def _offers(predator: dict | None, key: str, clan: dict) -> bool:
    """Whether the predator type offers this Discipline to this clan (same rules as src/lib/predators/offers.ts)."""
    for entry in (predator or {}).get("disciplines") or []:
        name, inside = _split(entry)
        if canonical_key(name) != key:
            continue
        limit = re.match(r"^(.*)\s+only$", inside or "", re.I)
        if limit is None:
            return True
        clans = [resolve_clan(c)["key"] for c in re.split(r"\s+or\s+", limit.group(1), flags=re.I)]
        if clan["key"] is not None and clan["key"] in clans:
            return True
    return False


def _fold(s: str) -> str:
    """"Lockpicking" is "Lock Picking"."""
    return re.sub(r"[\s-]+", "", s.lower())


def _misses_specialty(predator: dict | None, specialties: dict) -> bool:
    entries = (predator or {}).get("specialties") or []
    for entry in entries:
        name, inside = _split(entry)
        own = specialties.get(canonical_key(name), [])
        # "specific animal" leaves the choice open: any specialty in that skill counts.
        if inside is None or re.match(r"specific\b", inside, re.I):
            if own:
                return False
        elif {_fold(n) for n in [inside, *re.split(r"\s+or\s+", inside, flags=re.I)]} & {_fold(s) for s in own}:
            return False
    return bool(entries)


def _traits(r: Reader, root: dict, sheet: dict, extras: list) -> None:
    thin = sheet["clan"]["kind"] == "thin-blood"
    predator = text(get(root, "predator_type"))
    if thin and predator is not None:
        r.warn("predator-thin-blood", ["predator_type"], at(root, "predator_type"), "ignored for thin-blood")
        predator = None

    def rated(section: str, names: list[str], fallback: int, lo: int) -> dict:
        out = {n: fallback for n in names}
        m = get(root, section)
        if not isinstance(m, dict):
            return out
        for raw, v in m.items():
            key = canonical_key(raw)
            if key in names:
                out[key] = r.dot(v, fallback, lo, 5, [section, key], Where(m, raw))
            else:
                code = "unknown-attribute" if section == "attributes" else "unknown-skill"
                r.warn(code, [section, str(raw)], Where(m, raw, True), "kept as written")
                extras.append({"key": f"{section}.{raw}", "value": plain(v)})
        return out

    attributes = rated("attributes", ATTRIBUTES, 1, 1)
    skills = rated("skills", SKILLS, 0, 0)
    specialties: dict = {}
    sm = get(root, "specialties")
    if isinstance(sm, dict):
        for raw, v in sm.items():
            key = canonical_key(raw)
            items = text_list(v)
            if not items:
                continue
            specialties[key] = items
            holds = RULES["specialtiesAnyDots"].get(key, skills.get(key, 0))
            if holds == 0:
                r.warn("specialty-no-dots", ["specialties", key], Where(sm, raw, True), "skill has no dots")
            elif len(items) > holds:
                r.warn("too-many-specialties", ["specialties", key], Where(sm, raw, True), "more specialties than it holds")
    if _misses_specialty(find_predator(predator), specialties):
        r.warn("predator-specialty", ["predator_type"], at(root, "predator_type", True), "the predator type's specialty is missing")

    generation = r.opt_int(get(root, "generation"), 4, 16, ["generation"], at(root, "generation"))
    lo, hi = (0, 0) if thin else RULES["generation"].get(str(generation), (0, 10))
    # One nobody wrote is 1 (thin-blood 0), or the nearest the generation allows.
    potency = r.dot(get(root, "blood_potency"), min(hi, max(lo, 1)), 0, 10, ["blood_potency"], at(root, "blood_potency"))
    if thin and generation is not None and generation < 14:
        r.warn("thin-blood-generation", ["generation"], at(root, "generation"), "thin-bloods are 14th to 16th")
    if not lo <= potency <= hi:
        r.warn("blood-potency-range", ["blood_potency"], at(root, "blood_potency"), "outside what the generation allows")

    sheet.update({
        "predatorType": predator,
        "generation": generation,
        "bloodPotency": potency,
        "sire": text(get(root, "sire")),
        "concept": text(get(root, "concept")),
        "ambition": text(get(root, "ambition")),
        "desire": text(get(root, "desire")),
        "attributes": attributes,
        "skills": skills,
        "specialties": specialties,
    })


def _label(key: str, raw: str) -> str:
    if key == "thin_blood_alchemy":
        return "Thin-blood Alchemy"
    if key not in DISCIPLINES:
        return str(raw).strip()
    return " ".join(w[0].upper() + w[1:] for w in key.split("_"))


def _out_of_clan(key: str, clan: dict) -> bool:
    if key not in DISCIPLINES or clan["kind"] in ("caitiff", "custom"):
        return False
    if clan["kind"] == "thin-blood":
        return key != "thin_blood_alchemy"
    return key not in RULES["inClan"].get(clan["key"], [])


def _power(r: Reader, item: Any, seq: Any, i: int, path: list) -> dict | None:
    blank = {"name": "", "level": None, "pool": None, "rouse": None, "requires": None, "note": None}
    if isinstance(item, dict):
        return {
            "name": text(get(item, "name")) or "",
            "level": r.opt_int(get(item, "level"), 1, 5, path + ["level"], at(item, "level")),
            "pool": text(get(item, "pool")),
            "rouse": r.opt_int(get(item, "rouse"), 0, 5, path + ["rouse"], at(item, "rouse")),
            "requires": text(get(item, "requires")),
            "note": text(get(item, "note")),
        }
    if isinstance(item, list):
        return None
    name = text(item)
    return None if name is None else {**blank, "name": name}


def _rites(r: Reader, node: Any, path: list, dots: int) -> list[dict]:
    """Rituals, ceremonies or formulae: a name, or name/level/note (same rules as readRites in the app)."""
    items = node if isinstance(node, list) else [] if node is None else [node]
    out: list[dict] = []
    for i, item in enumerate(items):
        if isinstance(item, dict):
            rite = {
                "name": text(get(item, "name")) or "",
                "level": r.opt_int(get(item, "level"), 1, 5, path + [i, "level"], at(item, "level")),
                "note": text(get(item, "note")),
            }
            if rite["level"] is not None and rite["level"] > dots:
                r.warn("rite-level-high", path + [i], Where(node, i) if isinstance(node, list) else NOWHERE, "level above dots")
            out.append(rite)
        elif not isinstance(item, list):
            name = text(item)
            if name is not None:
                out.append({"name": name, "level": None, "note": None})
    return out


def _disciplines_error(root: dict) -> dict | None:
    """1.04: all 12 listed, each a section with dots (same rules and messages as disciplinesError in the app)."""
    hit = find(root, "disciplines")
    section = hit[1] if hit else None
    entries = list(section.items()) if isinstance(section, dict) else []
    present = {canonical_key(k) for k, _ in entries}
    missing = [k for k in DISCIPLINES if k not in present]
    if missing:
        labels = ", ".join(_label(k, k) for k in missing)
        return {
            "message": f"Disciplines missing: {labels}. List all 12, with dots: 0 for any you haven't learned.",
            "line": Where(root, hit[0], True).line() if hit else None,
        }
    for k, v in entries:
        key = str(k)
        line = Where(section, k, True).line()
        if v is not None and not isinstance(v, (dict, list)) and str(v) != "":
            value = str(v).lower() if isinstance(v, bool) else str(v)
            return {"message": f"{key}: {value} is the old short form (line {line}). Write {key}: with dots: {value} on the line under it.", "line": line}
        if not isinstance(v, dict) or find(v, "dots") is None:
            return {"message": f"{key} needs a dots: line (line {line}).", "line": line}
    return None


def _disciplines(r: Reader, m: Any, clan: dict, predator: dict | None) -> list[dict]:
    out: list[dict] = []
    if not isinstance(m, dict):
        return out
    for raw, v in m.items():
        key = canonical_key(raw)
        path = ["disciplines", key]
        long = isinstance(v, dict)
        field = (lambda k: get(v, k)) if long else (lambda k: None)
        d = {
            "key": key,
            "label": _label(key, raw),
            "dots": r.dot(field("dots") if long else v, 0, 0, 5, path + ["dots"] if long else path, at(v, "dots") if long else Where(m, raw)),
            "outOfClan": _out_of_clan(key, clan),
            "powers": [],
            "rituals": [],
            "ceremonies": [],
            "formulae": [],
            "method": text(field("method")),
        }
        for lst in ("rituals", "ceremonies", "formulae"):
            d[lst] = _rites(r, field(lst), path + [lst], d["dots"])
        pn = field("powers")
        items = pn if isinstance(pn, list) else [] if pn is None else [pn]
        for i, item in enumerate(items):
            p = _power(r, item, pn, i, path + ["powers", i])
            if p is None:
                continue
            d["powers"].append(p)
            if p["level"] is not None and p["level"] > d["dots"]:
                r.warn("power-level-high", path + ["powers", i], Where(pn, i) if isinstance(pn, list) else NOWHERE, "level above dots")
        if len(d["powers"]) > d["dots"]:
            r.warn("too-many-powers", path + ["powers"], at(v, "powers") if long else NOWHERE, "more powers than dots")
        for lst, owner in OWN_LIST.items():
            if key != owner and d[lst]:
                r.warn("misplaced-list", path + [lst], at(v, lst, True), "misplaced list")
        if key != "thin_blood_alchemy" and d["method"] is not None:
            r.warn("misplaced-list", path + ["method"], at(v, "method", True), "misplaced method")
        if d["outOfClan"] and d["dots"] > 0 and not _offers(predator, key, clan):
            r.warn("out-of-clan", path, Where(m, raw, True), "out of clan")
        out.append(d)
    return out


def _advantages(r: Reader, m: Any, section: str) -> list[dict]:
    out: list[dict] = []
    if not isinstance(m, dict):
        return out
    for raw, v in m.items():
        name = str(raw).strip()
        if not isinstance(v, dict):
            out.append({"name": name, "dots": r.dot(v, 0, 1, ADVANTAGE_DOTS_MAX, [section, name], Where(m, raw)), "from": None, "note": None})
            continue
        src = text(get(v, "from"))
        src = re.sub(r"[\s-]+", "_", src.lower()) if src else None
        out.append({
            "name": name,
            "dots": r.dot(get(v, "dots"), 0, 1, ADVANTAGE_DOTS_MAX, [section, name, "dots"], at(v, "dots")),
            "from": src if src in SOURCES else None,
            "note": text(get(v, "note")),
        })
    return out


def _check_thin_blood(r: Reader, sheet: dict) -> None:
    def count(lst: list) -> int:
        return sum(1 for a in lst if a["from"] == "thin_blood")

    if count(sheet["merits"]) != count(sheet["flaws"]):
        r.warn("thin-blood-mismatch", ["merits"], NOWHERE, "thin-blood merits and flaws differ")


def _convictions(r: Reader, root: dict) -> list[dict]:
    node = get(root, "convictions")
    items = node if isinstance(node, list) else [] if node is None else [node]
    out = []
    for item in items:
        if isinstance(item, dict):
            c = text(get(item, "conviction"))
            if c is not None:
                out.append({"conviction": c, "touchstone": text(get(item, "touchstone"))})
        else:
            c = text(item)
            if c is not None:
                out.append({"conviction": c, "touchstone": None})
    if len(out) > 3:
        r.warn("too-many-convictions", ["convictions"], at(root, "convictions"), "more than 3")
    return out


def _track(r: Reader, m: Any, formula: int, path: list) -> dict:
    mx_node = get(m, "max")
    mx = r.dot(mx_node, formula, 1, 30, path + ["max"], at(m, "max"))
    if mx != formula and find(m, "max") is not None:
        r.warn("max-differs", path + ["max"], at(m, "max"), "formula differs")
    agg = r.dot(get(m, "aggravated"), 0, 0, 30, path + ["aggravated"], at(m, "aggravated"))
    sup = r.dot(get(m, "superficial"), 0, 0, 30, path + ["superficial"], at(m, "superficial"))
    if agg > mx:
        r.warn("out-of-range", path + ["aggravated"], at(m, "aggravated"), "too much damage")
        agg = mx
    if sup > mx - agg:
        r.warn("out-of-range", path + ["superficial"], at(m, "superficial"), "too much damage")
        sup = mx - agg
    return {"max": mx, "superficial": sup, "aggravated": agg, "formula": formula}


def _tracking(r: Reader, m: Any, attrs: dict) -> dict:
    hum = get(m, "humanity")
    xp = get(m, "experience")
    rating = r.dot(get(hum, "rating"), 7, 0, 10, ["tracking", "humanity", "rating"], at(hum, "rating"))
    stains = r.dot(get(hum, "stains"), 0, 0, 10, ["tracking", "humanity", "stains"], at(hum, "stains"))
    if stains > 10 - rating:
        r.warn("out-of-range", ["tracking", "humanity", "stains"], at(hum, "stains"), "too many stains")
        stains = 10 - rating
    earned = r.dot(get(xp, "earned"), 0, 0, 9999, ["tracking", "experience", "earned"], at(xp, "earned"))
    spent = r.dot(get(xp, "spent"), 0, 0, 9999, ["tracking", "experience", "spent"], at(xp, "spent"))
    if spent > earned:
        r.warn("xp-overspent", ["tracking", "experience", "spent"], at(xp, "spent"), "overspent")

    hit = find(m, "id")
    ident = None
    if hit is not None:
        raw = hit[1]
        if isinstance(raw, str) and ID_PATTERN.match(raw):
            ident = raw
        elif raw is not None:
            r.warn("bad-id", ["tracking", "id"], Where(m, hit[0]), "id replaced")

    return {
        "hunger": r.dot(get(m, "hunger"), 1, 0, 5, ["tracking", "hunger"], at(m, "hunger")),
        "health": _track(r, get(m, "health"), attrs["stamina"] + 3, ["tracking", "health"]),
        "willpower": _track(r, get(m, "willpower"), attrs["composure"] + attrs["resolve"], ["tracking", "willpower"]),
        "humanity": {"rating": rating, "stains": stains},
        "experience": {"earned": earned, "spent": spent},
        "id": ident,
    }


RECEIPT_LIMIT = 30


def _is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def _die(v: Any) -> dict | None:
    if _is_int(v):
        return {"value": v, "hunger": False} if 1 <= v <= 10 else None
    if not isinstance(v, str):
        return None
    m = re.fullmatch(r"(h?)(s?)(\d+)", v)
    if not m or not 1 <= int(m[3]) <= 10:
        return None
    d = {"value": int(m[3]), "hunger": m[1] == "h"}
    if m[2]:
        d["surge"] = True
    return d


def _change_value(x: Any) -> bool:
    """A number or text, or (1.05 part B) a whole power or rite list: maps with a text name and plain fields."""
    if _is_int(x) or isinstance(x, str):
        return True
    return isinstance(x, list) and all(
        isinstance(e, dict) and isinstance(e.get("name"), str) and all(f is None or isinstance(f, (str, int, float, bool)) for f in e.values())
        for e in x
    )


def _receipt(v: Any) -> dict | None:
    """One receipt as the app's SavedReceipt (camelCase keys), or None when it can't be read."""
    if not isinstance(v, dict):
        return None
    out: dict = {}
    for k in ("no", "time", "kind", "input", "result"):
        x = v.get(k)
        if k == "no" and not (_is_int(x) and x >= 1):
            return None
        if k != "no" and not isinstance(x, str):
            return None
        out[k] = x
    if "changes" in v:
        c = v["changes"]
        if not isinstance(c, dict):
            return None
        for pair in c.values():
            if not (isinstance(pair, list) and len(pair) == 2 and all(_change_value(x) for x in pair)):
                return None
        out["changes"] = {str(k): list(p) for k, p in c.items()}
    if "roll" in v:
        roll = v["roll"]
        if not (isinstance(roll, dict) and _is_int(roll.get("difficulty")) and isinstance(roll.get("rerolled"), bool) and isinstance(roll.get("dice"), list)):
            return None
        dice = [_die(d) for d in roll["dice"]]
        if any(d is None for d in dice):
            return None
        out["roll"] = {"dice": dice, "difficulty": roll["difficulty"], "rerolled": roll["rerolled"]}
    if "parts" in v:
        if not (isinstance(v["parts"], list) and all(isinstance(x, str) for x in v["parts"])):
            return None
        out["parts"] = v["parts"]
    if "rouse" in v:
        ro = v["rouse"]
        if not (isinstance(ro, dict) and isinstance(ro.get("dice"), list) and all(_is_int(x) for x in ro["dice"]) and _is_int(ro.get("hunger_before")) and _is_int(ro.get("hunger_after"))):
            return None
        out["rouse"] = {"dice": ro["dice"], "hungerBefore": ro["hunger_before"], "hungerAfter": ro["hunger_after"]}
    if "surge" in v:
        if not (_is_int(v["surge"]) and v["surge"] >= 0):
            return None
        out["surge"] = v["surge"]
    if "reroll_of" in v:
        if not _is_int(v["reroll_of"]):
            return None
        out["rerollOf"] = v["reroll_of"]
    if "open" in v:
        if v["open"] is not True:
            return None
        out["open"] = True
    return out


def _receipts(r: Reader, root: dict) -> list[dict]:
    hit = find(root, "receipts")
    if hit is None or hit[1] is None:
        return []
    node = hit[1]
    if not isinstance(node, list):
        r.warn("bad-receipt", ["receipts"], Where(root, hit[0]), "receipts should be a list written by the app; ignored")
        return []
    out: list[dict] = []
    for i, item in enumerate(node):
        one = _receipt(plain(item))
        if one is None:
            r.warn("bad-receipt", ["receipts", i], Where(node, i), "A receipt the app can't read was left out")
        else:
            out.append(one)
    return out[-RECEIPT_LIMIT:]
