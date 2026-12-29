/** What a predator type gives at creation, as rules for the notes on a file (2.0): a specialty, and Disciplines. */
import { canonicalKey, resolveClan } from "@/lib/sheet/names";
import type { Clan } from "@/lib/sheet/types";
import type { PredatorType } from "./list";

/** "Blood Sorcery (Tremere or Banu Haqim only)" → its name, and the text in brackets. */
function split(entry: string): { name: string; inside: string | null } {
  const m = /^([^()]+?)\s*(?:\(([^()]*)\))?$/.exec(entry.trim());
  return m ? { name: m[1], inside: m[2] ?? null } : { name: entry.trim(), inside: null };
}

/** Whether `type` offers the Discipline `key` to this clan. */
export function offersDiscipline(type: PredatorType | null, key: string, clan: Clan): boolean {
  if (type === null) return false;
  return type.disciplines.some((entry) => {
    const { name, inside } = split(entry);
    if (canonicalKey(name) !== key) return false;
    const limit = inside === null ? null : /^(.*)\s+only$/i.exec(inside);
    if (!limit) return true;
    return clan.key !== null && limit[1].split(/\s+or\s+/i).some((label) => resolveClan(label).key === clan.key);
  });
}

/** The note when none of the type's specialties is on the sheet; null when one is, or there is no type. */
export function missingSpecialty(type: PredatorType | null, specialties: Record<string, string[]>): string | null {
  if (type === null || type.specialties.length === 0) return null;
  // "Lockpicking" is "Lock Picking", and "Ambushes or Traps" is either one.
  const fold = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");
  const held = type.specialties.some((entry) => {
    const { name, inside } = split(entry);
    const own = specialties[canonicalKey(name)] ?? [];
    // "specific animal" leaves the choice open: any specialty in that skill counts.
    if (inside === null || /^specific\b/i.test(inside)) return own.length > 0;
    const names = [inside, ...inside.split(/\s+or\s+/i)].map(fold);
    return own.some((s) => names.includes(fold(s)));
  });
  if (held) return null;
  const list = type.specialties;
  const choices = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
  const none = list.length === 1 ? "it isn't" : list.length === 2 ? "neither is" : "none is";
  return `${type.name} gives a specialty: ${choices}; ${none} on this sheet`;
}
