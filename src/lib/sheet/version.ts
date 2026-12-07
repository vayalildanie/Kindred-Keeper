/**
 * The `sheet:` line: which KindredKeeper version a file is for. Read from the raw text, not as a YAML number, so
 * 1.10 stays 1.10 (YAML would read it as 1.1). Compared as two whole numbers, major then minor.
 */
import format from "./data/format.json";

/** The newest format this app reads (its own version) and the oldest it still opens. */
export const FORMAT_APP: string = format.app;
export const FORMAT_MIN: string = format.min;

export type Version = [number, number];

/** "1.04", "1.4", "\"1.04\"" and "'1.04'" give [1, 4]; anything else gives null. */
export function parseVersion(raw: string): Version | null {
  const m = /^(["']?)(\d+)\.(\d+)\1$/.exec(raw.trim());
  return m ? [Number(m[2]), Number(m[3])] : null;
}

export function compareVersion(a: Version, b: Version): number {
  return a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1];
}

export type VersionStatus = "ok" | "missing" | "invalid" | "old" | "newer";

/** Finds the top-level `sheet:` line (comment and spaces removed) and says whether this app opens it. */
export function versionStatus(text: string): { status: VersionStatus; raw: string | null; line: number | null } {
  const lines = (text.startsWith("\uFEFF") ? text.slice(1) : text).split("\n");
  // The key is as forgiving as every other: any case, spaces before the colon (Sheet: 1.04, sheet : 1.04).
  const KEY = /^sheet\s*:/i;
  const i = lines.findIndex((l) => KEY.test(l));
  if (i < 0) return { status: "missing", raw: null, line: null };
  // trimEnd first: a Windows "\r" would stop `.*$` from reaching the end of the line.
  const raw = lines[i].replace(KEY, "").trimEnd().replace(/\s#.*$/, "").trim();
  const line = i + 1;
  if (/^kindredkeeper\/\d+$/i.test(raw)) return { status: "old", raw, line };
  const v = parseVersion(raw);
  if (!v) return { status: "invalid", raw, line };
  if (compareVersion(v, parseVersion(FORMAT_MIN)!) < 0) return { status: "old", raw, line };
  if (compareVersion(v, parseVersion(FORMAT_APP)!) > 0) return { status: "newer", raw, line };
  return { status: "ok", raw, line };
}

/** Saved by an older format: no `sheet:` line, or a version below `FORMAT_MIN`. */
export function isOldFormat(text: string): boolean {
  const { status } = versionStatus(text);
  return status === "missing" || status === "old";
}

/** The refusal for a file this app won't open because of its version, or null when the version is fine. */
export function versionError(text: string): { message: string; line: number | null } | null {
  const { status, raw, line } = versionStatus(text);
  if (status === "ok") return null;
  if (status === "old" && raw !== null && parseVersion(raw) !== null) {
    return { message: `This file is \`sheet: ${raw}\`; this version of KindredKeeper opens \`sheet: ${FORMAT_APP}\`.`, line };
  }
  if (status === "old") {
    return { message: "This file is from an older KindredKeeper and doesn't open any more. Copy your character into the new template.", line };
  }
  if (status === "newer") {
    return { message: `This file is for KindredKeeper ${raw}, newer than this app (${FORMAT_APP}). Reload the app to update, then try again.`, line };
  }
  return { message: `The file needs a first line saying which version it's for: sheet: ${FORMAT_APP}. Start from the template.`, line };
}
