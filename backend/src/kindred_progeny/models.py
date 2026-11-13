"""The current additive Progeny document. Camel-case names match the JSON contract."""

from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator

from .defaults import ATTRIBUTES, SKILLS, THEMES, clan_key
from .version import CURRENT_VERSION

Rating = Annotated[int, Field(strict=True, ge=0, le=5)]
Count = Annotated[int, Field(strict=True, ge=0)]
TrackSize = Annotated[int, Field(strict=True, ge=0, le=100)]
Ten = Annotated[int, Field(strict=True, ge=0, le=10)]


class DocumentModel(BaseModel):
    # Preserve custom data at every modeled level, including upstream metadata.
    model_config = ConfigDict(extra="allow", strict=True, allow_inf_nan=False)


class RuleText(DocumentModel):
    name: str = ""
    text: str = ""


class PredatorType(DocumentModel):
    name: str = ""
    summary: str = ""


class Specialty(DocumentModel):
    skill: str
    name: str


class Power(DocumentModel):
    name: str
    discipline: str = ""
    level: Rating = 0
    dicePool: str = ""
    rouseChecks: Count = 0
    cost: str | None = None
    summary: str = ""
    description: str = ""
    requiredTime: str = ""
    ingredients: str = ""

    @model_validator(mode="after")
    def default_cost(self) -> Self:
        if self.cost is None:
            self.cost = f"{self.rouseChecks} Rouse" if self.rouseChecks else "Free"
        return self


class Advantage(DocumentModel):
    name: str
    level: Rating = 0
    summary: str = ""
    description: str = ""
    levelDescriptions: dict[str, str] = Field(default_factory=dict)


class Touchstone(DocumentModel):
    name: str = ""
    description: str = ""
    # A conviction tied to this person. Independent convictions live at the root.
    conviction: str = ""


class Relationship(DocumentModel):
    name: str = ""
    role: str = ""
    note: str = ""


class Story(DocumentModel):
    history: str = ""
    appearance: str = ""
    haven: str = ""
    relationships: list[Relationship] = Field(default_factory=list)
    tenets: str = ""
    coterie: str = ""


class Purchase(DocumentModel):
    date: str = ""
    bought: str = ""
    cost: Count = 0


class Feeding(DocumentModel):
    night: str = ""
    prey: str = ""
    hunger: Rating = 0


class Advance(DocumentModel):
    xpTotal: Count = 0
    xpSpent: Count = 0
    # Validated on input, never emitted: it is Total minus Spent.
    xpAvailable: Count | None = Field(default=None, exclude=True)
    xpLog: list[Purchase] = Field(default_factory=list)
    planned: str = ""
    inventory: str = ""
    resonance: str = ""
    feeding: list[Feeding] = Field(default_factory=list)
    notes: str = ""

    @model_validator(mode="after")
    def balance(self) -> Self:
        available = self.xpTotal - self.xpSpent
        if available < 0:
            raise ValueError("xpSpent cannot exceed xpTotal")
        if self.xpAvailable is not None and self.xpAvailable != available:
            raise ValueError("xpAvailable must equal xpTotal minus xpSpent")
        return self


class Ephemeral(DocumentModel):
    hunger: Rating = 0
    superficialDamage: TrackSize = 0
    aggravatedDamage: TrackSize = 0
    superficialWillpowerDamage: TrackSize = 0
    aggravatedWillpowerDamage: TrackSize = 0
    humanityStains: Ten = 0


class CombatPools(DocumentModel):
    close: str = "Str + Brawl / Wpn"
    ranged: str = "Dex + Firearms"
    defense: str = "Dex + Athletics"
    alert: str = "Wits + Awareness"


class Combat(DocumentModel):
    pools: CombatPools = Field(default_factory=CombatPools)
    reference: str = ""
    notes: str = ""


class Powers(DocumentModel):
    notes: str = ""
    # Optional heading override keyed by discipline ID.
    groupHeadings: dict[str, str] = Field(default_factory=dict)


class Character(DocumentModel):
    model_config = ConfigDict(title="ProgenyDocument")

    version: str = Field(json_schema_extra={"const": CURRENT_VERSION})
    sourceVersion: str | int | None = None
    name: str = ""
    sheetNumber: str = ""
    clan: str = ""
    concept: str = ""
    subtitle: str | None = None
    sect: str = ""
    city: str = ""
    sire: str = ""
    player: str = ""
    chronicle: str = ""
    generation: int | str = ""
    bloodPotency: Ten = 1
    predatorType: PredatorType = Field(default_factory=PredatorType)
    description: str = ""
    attributes: dict[str, Rating] = Field(default_factory=lambda: dict.fromkeys(ATTRIBUTES, 1))
    skills: dict[str, Rating] = Field(default_factory=lambda: dict.fromkeys(SKILLS, 0))
    skillSpecialties: list[Specialty] = Field(default_factory=list)
    # Retain the established Progeny convention: disciplines is a list of POWERS.
    disciplines: list[Power] = Field(default_factory=list)
    disciplineLevels: dict[str, Rating] = Field(default_factory=dict)
    disciplineSummaries: dict[str, str] = Field(default_factory=dict)
    rituals: list[Power] = Field(default_factory=list)
    ceremonies: list[Power] = Field(default_factory=list)
    maxHealth: TrackSize | None = None
    willpower: TrackSize | None = None
    humanity: Ten = 7
    ephemeral: Ephemeral = Field(default_factory=Ephemeral)
    bane: RuleText = Field(default_factory=RuleText)
    compulsion: RuleText = Field(default_factory=RuleText)
    merits: list[Advantage] = Field(default_factory=list)
    flaws: list[Advantage] = Field(default_factory=list)
    convictions: list[str] = Field(default_factory=list)
    touchstones: list[Touchstone] = Field(default_factory=list)
    ambition: str = ""
    desire: str = ""
    powers: Powers = Field(default_factory=Powers)
    story: Story = Field(default_factory=Story)
    advance: Advance = Field(default_factory=Advance)
    combat: Combat = Field(default_factory=Combat)
    theme: str | None = None
    # Per-sheet overrides only. Default copy lives in schema/copy.json.
    text: dict[str, str] = Field(default_factory=dict)

    @field_validator("version")
    @classmethod
    def require_current_version(cls, value: str) -> str:
        if value != CURRENT_VERSION:
            raise ValueError(f"version must be {CURRENT_VERSION}")
        return value

    @field_validator("attributes", "skills", mode="before")
    @classmethod
    def fill_missing_keys(cls, value: object, info: ValidationInfo) -> object:
        if not isinstance(value, dict):
            return value
        defaults = {
            "attributes": dict.fromkeys(ATTRIBUTES, 1),
            "skills": dict.fromkeys(SKILLS, 0),
        }
        return {**defaults[info.field_name], **value}

    @field_validator("bane", "compulsion", mode="before", json_schema_input_type=str | RuleText)
    @classmethod
    def accept_plain_rule_text(cls, value: object) -> object:
        return {"text": value} if isinstance(value, str) else value

    @field_validator("theme")
    @classmethod
    def known_theme(cls, value: str | None) -> str | None:
        if value is not None and value not in THEMES:
            raise ValueError("theme must be noir, gothic, or one of the 16 clan-* themes")
        return value

    @model_validator(mode="before")
    @classmethod
    def single_predator_source(cls, data: object) -> object:
        """predatorType.name is the only predator source; matching duplicates are dropped."""
        if not isinstance(data, dict):
            return data
        predator_type = data.get("predatorType")
        name = predator_type.get("name", "") if isinstance(predator_type, dict) else ""
        data = dict(data)
        if "predator" in data:
            if data["predator"] != name:
                raise ValueError("predator conflicts with predatorType.name")
            del data["predator"]
        advance = data.get("advance")
        if isinstance(advance, dict) and "predatorType" in advance:
            if advance["predatorType"] != name:
                raise ValueError("advance.predatorType conflicts with predatorType.name")
            data["advance"] = {k: v for k, v in advance.items() if k != "predatorType"}
        return data

    def health_capacity(self) -> int:
        """Explicit maxHealth (0 counts), else Stamina + 3."""
        if self.maxHealth is not None:
            return self.maxHealth
        return self.attributes["stamina"] + 3

    def willpower_capacity(self) -> int:
        """Explicit willpower (0 counts), else Composure + Resolve."""
        if self.willpower is not None:
            return self.willpower
        return self.attributes["composure"] + self.attributes["resolve"]

    @model_validator(mode="after")
    def resolve_defaults(self) -> Self:
        state = self.ephemeral
        if state.superficialDamage + state.aggravatedDamage > self.health_capacity():
            raise ValueError("Health damage exceeds maxHealth")
        if (
            state.superficialWillpowerDamage + state.aggravatedWillpowerDamage
            > self.willpower_capacity()
        ):
            raise ValueError("Willpower damage exceeds willpower capacity")
        if state.humanityStains > 10 - self.humanity:
            raise ValueError("humanityStains exceeds empty Humanity boxes")
        if self.subtitle is None:
            self.subtitle = " · ".join(part for part in (self.clan, self.concept) if part)
        if self.theme is None:
            candidate = f"clan-{clan_key(self.clan)}"
            self.theme = candidate if candidate in THEMES else "noir"
        return self
