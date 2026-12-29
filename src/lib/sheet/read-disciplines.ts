/** Disciplines (1.04): all 12 listed, each a section with dots, powers and its own lists. */
import { isMap, isScalar, isSeq, type Pair } from "yaml";
import { findPredatorType } from "@/lib/predators/list";
import { offersDiscipline } from "@/lib/predators/offers";
import { DISCIPLINES, canonicalKey, inClanDisciplines } from "./names";
import { dotValue, optionalInt } from "./numbers";
import type { Clan, Discipline, Path, Power, Rite } from "./types";
import { findPair, keyText, pairs, textOf, type Warn } from "./yaml-nodes";

/** Which discipline may hold each extra list. */
const OWN_LIST = { rituals: "blood_sorcery", ceremonies: "oblivion", formulae: "thin_blood_alchemy" } as const;

function label(key: string, raw: string): string {
  if (key === "thin_blood_alchemy") return "Thin-blood Alchemy";
  if (!DISCIPLINES.includes(key)) return raw.trim();
  return key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

function isOutOfClan(key: string, clan: Clan): boolean {
  if (!DISCIPLINES.includes(key)) return false;
  if (clan.kind === "caitiff" || clan.kind === "custom") return false;
  if (clan.kind === "thin-blood") return key !== "thin_blood_alchemy";
  return !inClanDisciplines(clan).includes(key);
}

function readPower(node: unknown, path: Path, warn: Warn): Power | null {
  const blank: Power = { name: "", level: null, pool: null, rouse: null, requires: null, note: null };
  if (isScalar(node)) {
    const name = textOf(node);
    return name === null ? null : { ...blank, name };
  }
  if (!isMap(node)) return null;
  const v = (k: string) => findPair(node, k)?.value;
  return {
    name: textOf(v("name")) ?? "",
    level: optionalInt(v("level"), 1, 5, [...path, "level"], warn),
    pool: textOf(v("pool")),
    rouse: optionalInt(v("rouse"), 0, 5, [...path, "rouse"], warn),
    requires: textOf(v("requires")),
    note: textOf(v("note")),
  };
}

/**
 * 1.04: every one of the 12 is listed, each as a section with a dots: line. The first problem found, as a refusal
 * (missing Disciplines first, then each entry in file order), or null.
 */
export function disciplinesError(pair: Pair | undefined, lineAt: (node: unknown) => number | null): { message: string; line: number | null } | null {
  const entries = isMap(pair?.value) ? pairs(pair.value) : [];
  const present = new Set(entries.map((p) => canonicalKey(keyText(p))));
  const missing = DISCIPLINES.filter((k) => !present.has(k));
  if (missing.length > 0) {
    return {
      message: `Disciplines missing: ${missing.map((k) => label(k, k)).join(", ")}. List all 12, with dots: 0 for any you haven't learned.`,
      line: pair ? lineAt(pair.key) : null,
    };
  }
  for (const p of entries) {
    const key = keyText(p);
    const line = lineAt(p.key);
    const v = p.value;
    if (isScalar(v) && v.value !== null && v.value !== "") {
      const value = String(v.value);
      return { message: `${key}: ${value} is the old short form (line ${line}). Write ${key}: with dots: ${value} on the line under it.`, line };
    }
    if (!isMap(v) || !findPair(v, "dots")) return { message: `${key} needs a dots: line (line ${line}).`, line };
  }
  return null;
}

/**
 * Rituals, ceremonies or formulae: each a name, or a section with name, level (1 to 5) and note. A single name in
 * place of a list is one item. A level above the Discipline's dots is a file note.
 */
export function readRites(node: unknown, path: Path, dots: number, label: string, warn: Warn): Rite[] {
  const items = isSeq(node) ? node.items : node === undefined || node === null || (isScalar(node) && node.value === null) ? [] : [node];
  const out: Rite[] = [];
  items.forEach((item, i) => {
    if (isScalar(item)) {
      const name = textOf(item);
      if (name !== null) out.push({ name, level: null, note: null });
      return;
    }
    if (!isMap(item)) return;
    const v = (k: string) => findPair(item, k)?.value;
    const rite: Rite = { name: textOf(v("name")) ?? "", level: optionalInt(v("level"), 1, 5, [...path, i, "level"], warn), note: textOf(v("note")) };
    if (rite.level !== null && rite.level > dots) warn("rite-level-high", [...path, i], item, `${rite.name} is level ${rite.level} but ${label} has ${dots} dots`);
    out.push(rite);
  });
  return out;
}

export function readDisciplines(node: unknown, clan: Clan, warn: Warn, predatorType: string | null): Discipline[] {
  const out: Discipline[] = [];
  const predator = findPredatorType(predatorType);
  for (const p of pairs(node)) {
    const raw = keyText(p);
    const key = canonicalKey(raw);
    const path: Path = ["disciplines", key];
    const long = isMap(p.value);
    const field = (k: string) => (long ? findPair(p.value, k)?.value : undefined);

    const d: Discipline = {
      key,
      label: label(key, raw),
      dots: dotValue(long ? field("dots") : p.value, 0, 0, 5, long ? [...path, "dots"] : path, warn),
      outOfClan: isOutOfClan(key, clan),
      powers: [],
      rituals: [],
      ceremonies: [],
      formulae: [],
      method: textOf(field("method")),
    };

    for (const list of ["rituals", "ceremonies", "formulae"] as const) d[list] = readRites(field(list), [...path, list], d.dots, d.label, warn);

    const powersNode = field("powers");
    const powerItems = isSeq(powersNode) ? powersNode.items : powersNode === undefined ? [] : [powersNode];
    powerItems.forEach((item, i) => {
      const power = readPower(item, [...path, "powers", i], warn);
      if (power === null) return;
      d.powers.push(power);
      if (power.level !== null && power.level > d.dots) {
        warn("power-level-high", [...path, "powers", i], item, `${power.name} is level ${power.level} but ${d.label} has ${d.dots} dots`);
      }
    });
    if (d.powers.length > d.dots) {
      warn("too-many-powers", [...path, "powers"], powersNode, `${d.label} lists ${d.powers.length} powers for ${d.dots} dots`);
    }

    for (const [list, owner] of Object.entries(OWN_LIST)) {
      if (key !== owner && d[list as keyof typeof OWN_LIST].length > 0) {
        warn("misplaced-list", [...path, list], findPair(p.value, list)?.key, `${list} usually belong under ${label(owner, owner)}; kept as written`);
      }
    }
    if (key !== "thin_blood_alchemy" && d.method !== null) {
      warn("misplaced-list", [...path, "method"], findPair(p.value, "method")?.key, "method belongs under Thin-blood Alchemy; kept as written");
    }

    // Still out of clan (and priced so), but the predator type offers it, so there is nothing to point out (2.0).
    if (d.outOfClan && d.dots > 0 && !offersDiscipline(predator, key, clan)) warn("out-of-clan", path, p.key, `${d.label} is out of clan for ${clan.label}`);
    out.push(d);
  }
  return out;
}
