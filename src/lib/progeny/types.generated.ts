/**
 * GENERATED FILE - DO NOT EDIT.
 * Source: schema/progeny.schema.json. Regenerate with `npm run gen:types`.
 */

export type Version = string
export type Sourceversion = (string | number | null)
export type Name = string
export type Sheetnumber = string
export type Clan = string
export type Concept = string
export type Subtitle = (string | null)
export type Sect = string
export type City = string
export type Sire = string
export type Player = string
export type Chronicle = string
export type Generation = (number | string)
export type Bloodpotency = number
export type Name1 = string
export type Summary = string
export type Description = string
export type Skill = string
export type Name2 = string
export type Skillspecialties = Specialty[]
export type Name3 = string
export type Discipline = string
export type Level = number
export type Dicepool = string
export type Rousechecks = number
export type Cost = (string | null)
export type Summary1 = string
export type Description1 = string
export type Requiredtime = string
export type Ingredients = string
export type Disciplines = Power[]
export type Rituals = Power[]
export type Ceremonies = Power[]
export type Maxhealth = (number | null)
export type Willpower = (number | null)
export type Humanity = number
export type Hunger = number
export type Superficialdamage = number
export type Aggravateddamage = number
export type Superficialwillpowerdamage = number
export type Aggravatedwillpowerdamage = number
export type Humanitystains = number
export type Name4 = string
export type Text = string
export type Name5 = string
export type Level1 = number
export type Summary2 = string
export type Description2 = string
export type Merits = Advantage[]
export type Flaws = Advantage[]
export type Convictions = string[]
export type Name6 = string
export type Description3 = string
export type Conviction = string
export type Touchstones = Touchstone[]
export type Ambition = string
export type Desire = string
export type Notes = string
export type History = string
export type Appearance = string
export type Haven = string
export type Name7 = string
export type Role = string
export type Note = string
export type Relationships = Relationship[]
export type Tenets = string
export type Coterie = string
export type Xptotal = number
export type Xpspent = number
export type Xpavailable = (number | null)
export type Date = string
export type Bought = string
export type Cost1 = number
export type Xplog = Purchase[]
export type Planned = string
export type Inventory = string
export type Resonance = string
export type Night = string
export type Prey = string
export type Hunger1 = number
export type Feeding = Feeding1[]
export type Notes1 = string
export type Close = string
export type Ranged = string
export type Defense = string
export type Alert = string
export type Reference = string
export type Notes2 = string
export type Theme = (string | null)

export interface ProgenyDocument {
version: Version
sourceVersion?: Sourceversion
name?: Name
sheetNumber?: Sheetnumber
clan?: Clan
concept?: Concept
subtitle?: Subtitle
sect?: Sect
city?: City
sire?: Sire
player?: Player
chronicle?: Chronicle
generation?: Generation
bloodPotency?: Bloodpotency
predatorType?: PredatorType
description?: Description
attributes?: Attributes
skills?: Skills
skillSpecialties?: Skillspecialties
disciplines?: Disciplines
disciplineLevels?: Disciplinelevels
disciplineSummaries?: Disciplinesummaries
rituals?: Rituals
ceremonies?: Ceremonies
maxHealth?: Maxhealth
willpower?: Willpower
humanity?: Humanity
ephemeral?: Ephemeral
bane?: (string | RuleText)
compulsion?: (string | RuleText)
merits?: Merits
flaws?: Flaws
convictions?: Convictions
touchstones?: Touchstones
ambition?: Ambition
desire?: Desire
powers?: Powers
story?: Story
advance?: Advance
combat?: Combat
theme?: Theme
text?: Text1
[k: string]: unknown
}
export interface PredatorType {
name?: Name1
summary?: Summary
[k: string]: unknown
}
export interface Attributes {
[k: string]: number
}
export interface Skills {
[k: string]: number
}
export interface Specialty {
skill: Skill
name: Name2
[k: string]: unknown
}
export interface Power {
name: Name3
discipline?: Discipline
level?: Level
dicePool?: Dicepool
rouseChecks?: Rousechecks
cost?: Cost
summary?: Summary1
description?: Description1
requiredTime?: Requiredtime
ingredients?: Ingredients
[k: string]: unknown
}
export interface Disciplinelevels {
[k: string]: number
}
export interface Disciplinesummaries {
[k: string]: string
}
export interface Ephemeral {
hunger?: Hunger
superficialDamage?: Superficialdamage
aggravatedDamage?: Aggravateddamage
superficialWillpowerDamage?: Superficialwillpowerdamage
aggravatedWillpowerDamage?: Aggravatedwillpowerdamage
humanityStains?: Humanitystains
[k: string]: unknown
}
export interface RuleText {
name?: Name4
text?: Text
[k: string]: unknown
}
export interface Advantage {
name: Name5
level?: Level1
summary?: Summary2
description?: Description2
levelDescriptions?: Leveldescriptions
[k: string]: unknown
}
export interface Leveldescriptions {
[k: string]: string
}
export interface Touchstone {
name?: Name6
description?: Description3
conviction?: Conviction
[k: string]: unknown
}
export interface Powers {
notes?: Notes
groupHeadings?: Groupheadings
[k: string]: unknown
}
export interface Groupheadings {
[k: string]: string
}
export interface Story {
history?: History
appearance?: Appearance
haven?: Haven
relationships?: Relationships
tenets?: Tenets
coterie?: Coterie
[k: string]: unknown
}
export interface Relationship {
name?: Name7
role?: Role
note?: Note
[k: string]: unknown
}
export interface Advance {
xpTotal?: Xptotal
xpSpent?: Xpspent
xpAvailable?: Xpavailable
xpLog?: Xplog
planned?: Planned
inventory?: Inventory
resonance?: Resonance
feeding?: Feeding
notes?: Notes1
[k: string]: unknown
}
export interface Purchase {
date?: Date
bought?: Bought
cost?: Cost1
[k: string]: unknown
}
export interface Feeding1 {
night?: Night
prey?: Prey
hunger?: Hunger1
[k: string]: unknown
}
export interface Combat {
pools?: CombatPools
reference?: Reference
notes?: Notes2
[k: string]: unknown
}
export interface CombatPools {
close?: Close
ranged?: Ranged
defense?: Defense
alert?: Alert
[k: string]: unknown
}
export interface Text1 {
[k: string]: string
}
