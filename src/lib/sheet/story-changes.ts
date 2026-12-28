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
  const doc = parseDocument(withoutBom(text), { version: "1.2", uniqueKeys: true });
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

const withoutBom = (text: string) => (text.startsWith(BOM) ? text.slice(1) : text);
const lf = (text: string) => text.replace(/\r\n/g, "\n");
/** Lines as a snapshot holds them, always ending in a line break. */
const snapshot = (lines: string) => `=${lf(lines).replace(/([^\n])$/, "$1\n")}`;

/**
 * A section before and after a change: `"absent"`, or `"="` and its own lines. Removing the last entry leaves the
 * comments above it behind the section's end, so the shorter side takes those lines in too: both snapshots then stop
 * at the same place in the file, and undo doesn't write the comments twice.
 */
function sectionChange(beforeText: string, afterText: string, section: StorySection): [string, string] {
  const [a, b] = [beforeText, afterText].map((text) => {
    const body = withoutBom(text);
    const range = boundedSectionRange(body, section);
    if (!range) return { own: "absent", loose: null };
    return { own: snapshot(body.slice(...range)), loose: lf(/^(?:[ \t]*(?:#[^\n]*)?\n|[ \t]*\r\n)*/.exec(body.slice(range[1]))![0]) };
  });
  if (a.own === b.own || a.loose === null || b.loose === null) return [a.own, b.own];
  const extra = (one: string, other: string) => (one.endsWith(other) ? one.slice(0, one.length - other.length) : "");
  return [a.own + extra(a.loose, b.loose), b.own + extra(b.loose, a.loose)];
}

/** Where a snapshot stands in the text; null when the section reads differently, or has gained lines, since. */
function snapshotRange(body: string, section: StorySection, expected: string): [number, number] | null {
  const own = boundedSectionRange(body, section);
  if (!own) return null;
  let end = own[0];
  for (let lines = expected.split("\n").length - 1; lines > 0; lines--) {
    const nl = body.indexOf("\n", end);
    end = nl < 0 ? body.length : nl + 1;
  }
  return end >= own[1] && snapshot(body.slice(own[0], end)) === expected ? [own[0], end] : null;
}

/** Two changes to one section as one. The snapshots between them may stop at different lines, so the shorter follows the longer. */
export function joinSectionChanges([start, mid]: [ChangeValue, ChangeValue], [mid2, end]: [ChangeValue, ChangeValue]): [ChangeValue, ChangeValue] {
  if (![start, mid, mid2, end].every((v) => typeof v === "string" && v.startsWith("="))) return [start, end];
  const [m, m2] = [String(mid), String(mid2)];
  if (m.startsWith(m2)) return [start, end + m.slice(m2.length)];
  if (m2.startsWith(m)) return [start + m2.slice(m.length), end];
  return [start, end];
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

const isAdvantages = (section: StorySection): section is AdvantageSection => section !== "specialties" && section !== "convictions";

/** A snapshot's section, parsed. */
function sectionIn(raw: ChangeValue, section: StorySection): Pair | undefined {
  if (typeof raw !== "string" || !raw.startsWith("=")) return undefined;
  return findPair(parseDocument(raw.slice(1), { version: "1.2" }).contents, section);
}

/** Entries on both sides whose dots changed (1.14). */
function dotChanges(before: ChangeValue, after: ChangeValue, section: AdvantageSection): { name: string; from: number; to: number }[] {
  const read = (raw: ChangeValue) => readAdvantages(sectionIn(raw, section)?.value, section, () => {});
  const had = new Map(read(before).map((a) => [a.name, a.dots]));
  return read(after).flatMap(({ name, dots: to }) => {
    const from = had.get(name);
    return from === undefined || from === to ? [] : [{ name, from, to }];
  });
}

function namesInSection(raw: ChangeValue, section: StorySection): string[] {
  const pair = sectionIn(raw, section);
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

/** In words. Names `isNamed` says are already named elsewhere aren't listed as added or raised; "" when that leaves nothing. */
export function describeStoryChange(path: string, before: ChangeValue, after: ChangeValue, isNamed: (name: string) => boolean = () => false): string {
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const oldNames = namesInSection(before, section);
    const newNames = namesInSection(after, section);
    const added = beyond(newNames, oldNames);
    const shown = added.filter((n) => !isNamed(n));
    const dots = isAdvantages(section) ? dotChanges(before, after, section) : [];
    const shownDots = dots.filter((d) => d.to < d.from || !isNamed(d.name));
    const parts = [
      ...shown.map((n) => `+ ${n}`),
      ...beyond(oldNames, newNames).map((n) => `− ${n}`),
      ...shownDots.map((d) => `${d.name} ${d.from} → ${d.to}`),
    ];
    if (parts.length === 0 && added.length + dots.length > 0) return "";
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
    const [a, b] = sectionChange(beforeText, afterText, section);
    if (a !== b) out[`story.${section}`] = [a, b];
  }
  return out;
}

export function storyPreflight(text: string, path: string, expected: ChangeValue, dir: "undo" | "redo"): string | null {
  if (!isStoryPath(path) || typeof expected !== "string") return `${storyChangeLabel(path)} changed since, so \`${dir}\` stops here`;
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const body = withoutBom(text);
    const same = expected === "absent" ? boundedSectionRange(body, section) === null : snapshotRange(body, section, expected) !== null;
    if (!same) return `${storyChangeLabel(path)} changed since, so \`${dir}\` stops here`;
    return null;
  }
  const field = path.slice("story.".length) as StoryScalarField;
  const now = physicalStoryScalar(text, field);
  if (now !== expected) {
    return `${storyChangeLabel(path)} is ${fmt(now ?? "absent")} now, not ${fmt(expected)}, so \`${dir}\` stops here`;
  }
  return null;
}

/** Writes a change's `value` over `now`, the value `storyPreflight` found there. */
export function applyStoryChange(text: string, path: string, value: ChangeValue, now: ChangeValue): string {
  if (!isStoryPath(path) || typeof value !== "string") throw new Error(`Unknown story change ${path}`);
  if (isSectionPath(path)) {
    const section = path.slice("story.".length) as StorySection;
    const bom = text.startsWith(BOM);
    const body = withoutBom(text);
    const range = now === "absent" ? null : snapshotRange(body, section, String(now));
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
