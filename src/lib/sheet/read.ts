/**
 * readSheet: opens a KindredKeeper YAML character (docs/CHARACTER-FORMAT.md).
 * Only invalid YAML, duplicate keys and a missing name or clan block opening;
 * everything else becomes a default plus, where useful, a warning.
 */
import { LineCounter, isMap, isScalar, parseDocument } from "yaml";
import type { YAMLMap } from "yaml";
import { ATTRIBUTES, SKILLS, canonicalKey, resolveClan } from "./names";
import { budgets, readAdvantages, readConvictions } from "./read-advantages";
import { disciplinesError, readDisciplines } from "./read-disciplines";
import { versionError } from "./version";
import { readTracking } from "./read-tracking";
import { readTraits } from "./read-traits";
import { readReceipts } from "./receipts";
import type { ReadResult, Sheet, Warning } from "./types";
import { findPair, keyText, lineOf, makeWarn, pairs, plain, textOf } from "./yaml-nodes";

const BOM = "﻿";

/** Known top-level sections in template order (the editor inserts new sections in this order). */
export const KNOWN_SECTIONS: readonly string[] = [
  "sheet", "name", "clan", "predator_type", "generation", "blood_potency", "sire", "concept", "ambition", "desire",
  "attributes", "skills", "specialties", "disciplines", "merits", "backgrounds", "loresheets", "flaws", "convictions", "notes", "tracking", "receipts",
];

/** Sections that hold `name: value` lines. */
const MAP_SECTIONS = ["attributes", "skills", "specialties", "disciplines", "merits", "backgrounds", "loresheets", "flaws", "tracking"];

/** Sections whose keys are stat names, so two spellings of one name are a duplicate. */
const FOLDED_SECTIONS = ["attributes", "skills", "specialties", "disciplines", "tracking"];

/**
 * The first key (in the root, the stat sections and tracking's own maps) that
 * repeats once case and spaces are folded, e.g. `Animal Ken` and `animal_ken`.
 */
function canonicalDuplicate(root: YAMLMap, lc: LineCounter): { key: string; line: number | null } | null {
  const maps: unknown[] = [root];
  for (const s of FOLDED_SECTIONS) {
    const v = findPair(root, s)?.value;
    maps.push(v);
    if (s === "tracking") for (const p of pairs(v)) maps.push(p.value);
  }
  for (const m of maps) {
    const seen = new Set<string>();
    for (const p of pairs(m)) {
      const k = canonicalKey(keyText(p));
      if (seen.has(k)) return { key: k, line: lineOf(lc, p.key) };
      seen.add(k);
    }
  }
  return null;
}

export function readSheet(text: string): ReadResult {
  const source = text.startsWith(BOM) ? text.slice(1) : text;
  const lc = new LineCounter();
  const doc = parseDocument(source, { version: "1.2", uniqueKeys: true, prettyErrors: true, lineCounter: lc });

  if (doc.errors.length > 0) {
    const e = doc.errors[0];
    const line = e.linePos?.[0]?.line ?? null;
    const detail = e.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");
    return { ok: false, error: { message: `This file isn't valid YAML${line ? ` (line ${line})` : ""}: ${detail}`, line } };
  }

  const root = doc.contents;
  if (!isMap(root)) return { ok: false, error: { message: "The file needs a name: line", line: null } };

  const dup = canonicalDuplicate(root, lc);
  if (dup) return { ok: false, error: { message: `"${dup.key}" appears twice (line ${dup.line}); keep one`, line: dup.line } };

  const version = versionError(source);
  if (version) return { ok: false, error: version };

  const required = (key: "name" | "clan") => {
    const pair = findPair(root, key);
    const value = pair ? textOf(pair.value) : null;
    return { value, line: pair ? lineOf(lc, pair.key) : null };
  };
  const name = required("name");
  if (name.value === null) return { ok: false, error: { message: "The file needs a name: line", line: name.line } };
  const clanText = required("clan");
  if (clanText.value === null) return { ok: false, error: { message: "The file needs a clan: line", line: clanText.line } };
  const disciplines = disciplinesError(findPair(root, "disciplines"), (node) => lineOf(lc, node));
  if (disciplines) return { ok: false, error: disciplines };

  const warnings: Warning[] = [];
  const warn = makeWarn(lc, warnings);
  const clan = resolveClan(clanText.value);
  if (clan.kind === "custom") {
    warn("unknown-clan", ["clan"], findPair(root, "clan")?.value, `"${clan.label}" isn't a clan the app knows: no clan colour or in-clan list`);
  }

  const sheet: Sheet = {
    name: name.value,
    clan,
    predatorType: null,
    generation: null,
    bloodPotency: clan.kind === "thin-blood" ? 0 : 1,
    sire: null,
    concept: null,
    ambition: null,
    desire: null,
    notes: "",
    attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, 1])),
    skills: Object.fromEntries(SKILLS.map((s) => [s, 0])),
    specialties: {},
    disciplines: [],
    merits: [],
    backgrounds: [],
    loresheets: [],
    flaws: [],
    convictions: [],
    tracking: {
      hunger: 1,
      health: { max: 4, superficial: 0, aggravated: 0, formula: 4 },
      willpower: { max: 2, superficial: 0, aggravated: 0, formula: 2 },
      humanity: { rating: 7, stains: 0 },
      experience: { earned: 0, spent: 0 },
      id: null,
    },
    extras: [],
    budgets: { advantages: { used: 0, limit: 7 }, flaws: { used: 0, limit: 2 } },
    receipts: [],
  };
  Object.assign(sheet, readTraits(root, sheet, warn));
  const section = (key: string) => findPair(root, key)?.value;
  // A section that should hold `name: value` lines but holds text or a list: keep it and say so.
  for (const key of MAP_SECTIONS) {
    const pair = findPair(root, key);
    const v = pair?.value;
    if (!pair || isMap(v) || v === null || v === undefined || (isScalar(v) && v.value === null)) continue;
    warn("not-a-section", [key], v, `${key} should be "name: value" lines, one per line with a space after each colon; kept as written`);
    sheet.extras.push({ key: keyText(pair), value: plain(v) });
  }
  sheet.disciplines = readDisciplines(section("disciplines"), clan, warn);
  for (const s of ["merits", "backgrounds", "loresheets", "flaws"] as const) sheet[s] = readAdvantages(section(s), s, warn);
  sheet.convictions = readConvictions(section("convictions"), warn);
  sheet.budgets = budgets(sheet, warn);
  sheet.tracking = readTracking(section("tracking"), sheet.attributes, warn);
  sheet.receipts = readReceipts(section("receipts"), warn);
  const notesPair = findPair(root, "notes");
  if (notesPair) {
    const v = notesPair.value;
    if (v === null || v === undefined || (isScalar(v) && v.value === null)) {
      sheet.notes = "";
    } else if (isScalar(v) && v.value !== null) {
      sheet.notes = String(v.value);
    } else {
      sheet.notes = null;
      sheet.extras.push({ key: keyText(notesPair), value: plain(v) });
    }
  }
  for (const p of root.items) {
    if (!KNOWN_SECTIONS.includes(canonicalKey(keyText(p)))) sheet.extras.push({ key: keyText(p), value: plain(p.value) });
  }
  return { ok: true, sheet, warnings, doc };
}
