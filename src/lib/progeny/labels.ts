/** Grouped trait IDs and display labels. Labels never drive a calculation. */
import copy from "../../../schema/copy.json";
import { ATTRIBUTES, SKILLS } from "./defaults";
import type { ProgenyDocument } from "./types.generated";

export interface TraitGroups {
  physical: readonly string[];
  social: readonly string[];
  mental: readonly string[];
}

/** The contract lists traits physical, social, mental in runs of equal size. */
function group(ids: readonly string[]): TraitGroups {
  const n = ids.length / 3;
  return { physical: ids.slice(0, n), social: ids.slice(n, 2 * n), mental: ids.slice(2 * n) };
}

export const ATTRIBUTE_IDS: TraitGroups = group(ATTRIBUTES);
export const SKILL_IDS: TraitGroups = group(SKILLS);

const COPY: Readonly<Record<string, string>> = copy;

/** `doc.text[key] ?? copy[key] ?? last key segment`. */
export function labelFor(doc: ProgenyDocument, key: string): string {
  const override = doc.text !== undefined && Object.hasOwn(doc.text, key) ? doc.text[key] : undefined;
  if (override !== undefined) return override;
  if (Object.hasOwn(COPY, key)) return COPY[key] as string;
  return key.slice(key.lastIndexOf(".") + 1);
}
