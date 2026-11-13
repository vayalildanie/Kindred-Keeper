"""Stable trait IDs and presentation defaults. Labels never identify game mechanics."""

ATTRIBUTES = (
    "strength",
    "dexterity",
    "stamina",
    "charisma",
    "manipulation",
    "composure",
    "intelligence",
    "wits",
    "resolve",
)
SKILLS = (
    "athletics",
    "brawl",
    "craft",
    "drive",
    "firearms",
    "larceny",
    "melee",
    "stealth",
    "survival",
    "animal ken",
    "etiquette",
    "insight",
    "intimidation",
    "leadership",
    "performance",
    "persuasion",
    "streetwise",
    "subterfuge",
    "academics",
    "awareness",
    "finance",
    "investigation",
    "medicine",
    "occult",
    "politics",
    "science",
    "technology",
)
CLANS = (
    "banu-haqim",
    "brujah",
    "caitiff",
    "gangrel",
    "hecata",
    "lasombra",
    "malkavian",
    "ministry",
    "nosferatu",
    "ravnos",
    "salubri",
    "thin-blood",
    "toreador",
    "tremere",
    "tzimisce",
    "ventrue",
)
THEMES = {"noir", "gothic", *(f"clan-{clan}" for clan in CLANS)}


def clan_key(clan: str) -> str:
    key = clan.strip().lower().removeprefix("clan ").removeprefix("the ")
    key = "-".join(key.replace("_", " ").split())
    return "thin-blood" if key in {"thin-bloods", "thinblood"} else key
