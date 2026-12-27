import { isMap, isScalar, isSeq, parseDocument } from "yaml";
import type { Node, Pair, YAMLMap } from "yaml";
import { insertSection, removeStoryKey, setStoryText, type StoryScalarField } from "./edit";
import { canonicalKey, keyWords } from "./names";
import { readSheet } from "./read";
import { readAdvantages, readConvictions, type AdvantageSection } from "./read-advantages";
import type { ChangeValue, Changes } from "./receipts";
import { findPair, keyText, pairs, textList } from "./yaml-nodes";

const BOM = "\uFEFF";

export const STORY_SCALAR_FIELDS: readonly StoryScalarField[] = [
  "concept",
  "sire",
  "ambition",
  "desire",
  "predator_type",
];

/** Sections kept in receipts as their own text. */
type StorySection = AdvantageSection | "specialties" | "convictions";

const STORY_SECTIONS: readonly StorySection[] = ["specialties", "merits", "backgrounds", "loresheets", "flaws", "convictions"];

const LABELS: Record<StoryScalarField | StorySection, string> = {
  concept: "Concept",
  sire: "Sire",
  ambition: "Ambition",
  desire: "Desire",
  predator_type: "Predator Type",
  merits: "Merits",
  backgrounds: "Backgrounds",
  loresheets: "Loresheets",
  flaws: "Flaws",
  specialties: "Specialties",
  convictions: "Convictions",
};

function parseRoot(text: string): YAMLMap | null {
  const source = text.startsWith(BOM) ? text.slice(1) : text;
  const doc = parseDocument(source, { version: "1.2", uniqueKeys: true });
  return isMap(doc.contents) ? doc.contents : null;
}

function afterPair(body: string, pair: Pair): number {
  const v = pair.value as Node | null;
  return afterLine(body, v?.range ? v.range[1] : (pair.key as Node).range![1]);
}

function afterLine(body: string, end: number): number {
  if (end > 0 && body[end - 1] === "\n") return end;
  const nl = body.indexOf("\n", end);
  return nl >= 0 ? nl + 1 : body.length;
}

function boundedSectionRange(body: string, section: StorySection): [number, number] | null {
  const doc = parseDocument(body, { version: "1.2", uniqueKeys: true });
  if (!isMap(doc.contents)) return null;
  const pair = findPair(doc.contents, section);
  if (!pair) return null;
  const lineStart = body.lastIndexOf("\n", (pair.key as Node).range![0] - 1) + 1;
  const v = pair.value;
  const last = (isMap(v) || isSeq(v)) && !v.flow ? v.items[v.items.length - 1] : undefined;
  // A block section ends with its last entry's line, so comments after it aren't part of the snapshot.
  if (isMap(v) && last) return [lineStart, afterPair(body, last as Pair)];
  if (isSeq(v) && last) return [lineStart, afterLine(body, (last as Node).range![1])];
  return [lineStart, afterPair(body, pair)];
}

/** `"absent"`, or `"="` and the section's own lines, always ending in a line break. */
function boundedSectionSource(text: string, section: StorySection): string {
  const body = text.startsWith(BOM) ? text.slice(1) : text;
  const range = boundedSectionRange(body, section);
  if (!range) return "absent";
  return `=${body.slice(range[0], range[1]).replace(/\r\n/g, "\n").replace(/([^\n])$/, "$1\n")}`;
}

/** Physical scalar state in YAML: `"absent"`, `"blank"`, or `"=" + value` (never derived from clan). */
export function physicalStoryScalar(text: string, field: StoryScalarField): string | null {
  const root = parseRoot(text);
  if (!root) return null;
  const pair = findPair(root, field);
  if (!pair) return "absent";
  const v = pair.value;
  if (v === null || v === undefined || (isScalar(v) && v.value === null)) return "blank";
  if (isScalar(v)) return `=${String(v.value)}`;
  return null;
}

/** Whether a change path holds a whole section's text (specialties, advantages, flaws, convictions). */
export function isSectionPath(path: string): boolean {
  if (!path.startsWith("story.")) return false;
  return (STORY_SECTIONS as readonly string[]).includes(path.slice("story.".length));
}

export function isStoryPath(path: string): boolean {
  if (!path.startsWith("story.")) return false;
  const key = path.slice("story.".length);
  return (STORY_SCALAR_FIELDS as readonly string[]).includes(key) || (STORY_SECTIONS as readonly string[]).includes(key);
}

export function storyChangeLabel(path: string): string {
  const key = path.slice("story.".length) as StoryScalarField | StorySection;
  return LABELS[key] ?? key;
}

const fmt = (v: ChangeValue) => {
  if (typeof v !== "string") return String(v);
  if (v === "absent" || v === "blank") return "(none)";
  return v.startsWith("=") ? v.slice(1) || "(none)" : v;
};

function namesInSection(raw: ChangeValue, section: StorySection): string[] {
  if (typeof raw !== "string" || !raw.startsWith("=")) return [];
  const doc = parseDocument(raw.slice(1), { version: "1.2" });
  if (!isMap(doc.contents)) return [];
  const pair = findPair(doc.contents, section);
  if (!pair) return [];
  if (section === "specialties") {
    return pairs(pair.value).flatMap((p) => textList(p.value).map((name) => `${keyWords(canonicalKey(keyText(p)))} (${name})`));
  }
  if (section === "convictions") return readConvictions(pair.value, () => {}).map((c) => c.conviction);
  return readAdvantages(pair.value, section, () => {}).map((a) => a.name);
}

/** What `list` has beyond `other`, counting repeats. */
function beyond(list: string[], other: string[]): string[] {
  const rest = [...other];
  return list.filter((n) => {
    const i = rest.indexOf(n);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
}

/** In words. Names `isNamed` says are already named elsewhere aren't listed as added; "" when that leaves nothing. */
export function describeStoryChange(path: string, before: ChangeValue, after: ChangeValue, isNamed: (name: string) => boolean = () => false): string {
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const oldNames = namesInSection(before, section);
    const newNames = namesInSection(after, section);
    const added = beyond(newNames, oldNames);
    const shown = added.filter((n) => !isNamed(n));
    const parts = [...shown.map((n) => `+ ${n}`), ...beyond(oldNames, newNames).map((n) => `− ${n}`)];
    if (parts.length === 0 && added.length > 0) return "";
    return `${storyChangeLabel(path)}: ${parts.length > 0 ? parts.join(", ") : "updated"}`;
  }
  return `${storyChangeLabel(path)} ${fmt(before)} → ${fmt(after)}`;
}

export function diffStory(beforeText: string, afterText: string): Changes {
  const out: Changes = {};
  for (const field of STORY_SCALAR_FIELDS) {
    const a = physicalStoryScalar(beforeText, field);
    const b = physicalStoryScalar(afterText, field);
    if (a !== null && b !== null && a !== b) out[`story.${field}`] = [a, b];
  }
  for (const section of STORY_SECTIONS) {
    const a = boundedSectionSource(beforeText, section);
    const b = boundedSectionSource(afterText, section);
    if (a !== b) out[`story.${section}`] = [a, b];
  }
  return out;
}

export function storyPreflight(text: string, path: string, expected: ChangeValue, dir: "undo" | "redo"): string | null {
  if (!isStoryPath(path) || typeof expected !== "string") return `${storyChangeLabel(path)} changed since, so \`${dir}\` stops here`;
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const now = boundedSectionSource(text, section);
    if (now !== expected) return `${storyChangeLabel(path)} changed since, so \`${dir}\` stops here`;
    return null;
  }
  const field = path.slice("story.".length) as StoryScalarField;
  const now = physicalStoryScalar(text, field);
  if (now !== expected) {
    return `${storyChangeLabel(path)} is ${fmt(now ?? "absent")} now, not ${fmt(expected)}, so \`${dir}\` stops here`;
  }
  return null;
}

export function applyStoryChange(text: string, path: string, value: ChangeValue): string {
  if (!isStoryPath(path) || typeof value !== "string") throw new Error(`Unknown story change ${path}`);
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const bom = text.startsWith(BOM);
    const body = bom ? text.slice(1) : text;
    const range = boundedSectionRange(body, section);
    const replaced = (range: [number, number], insert: string) => {
      const out = (bom ? BOM : "") + body.slice(0, range[0]) + insert + body.slice(range[1]);
      if (!readSheet(out).ok) throw new Error(`${section} replay produced an invalid sheet`);
      return out;
    };
    if (value === "absent") return range ? replaced(range, "") : text;
    if (!value.startsWith("=")) throw new Error(`Invalid section snapshot for ${section}`);
    const fragment = value.slice(1);
    const fragDoc = parseDocument(fragment, { version: "1.2", uniqueKeys: true });
    if (
      fragDoc.errors.length > 0 ||
      !isMap(fragDoc.contents) ||
      fragDoc.contents.items.length !== 1 ||
      canonicalKey(keyText(fragDoc.contents.items[0])) !== section
    ) {
      throw new Error(`Invalid section snapshot for ${section}`);
    }
    if (!range) return insertSection(text, section, fragment);
    return replaced(range, body.includes("\r\n") ? fragment.replace(/\r?\n/g, "\r\n") : fragment);
  }
  const field = path.slice("story.".length) as StoryScalarField;
  if (value === "absent") return removeStoryKey(text, field);
  if (value === "blank") return setStoryText(text, field, "");
  if (value.startsWith("=")) return setStoryText(text, field, value.slice(1));
  throw new Error(`Invalid story change value for ${field}`);
}
