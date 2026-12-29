/** A valid character text: the sheet line, name, clan and all 12 Disciplines in the long form. */
import { DISCIPLINES } from "./names";
import { FORMAT_APP } from "./version";

/** Where blood magic lists live; a blank section shows each one as an empty list. */
const OWN_LIST: Record<string, string> = { blood_sorcery: "rituals", oblivion: "ceremonies", thin_blood_alchemy: "formulae" };

const indent = (body: string) =>
  body
    .split("\n")
    .map((l) => `    ${l}`)
    .join("\n");

/**
 * "disciplines:" and each of the 12 in list order (`dots: 0`, plus an empty blood-magic list where one belongs).
 * `entries[key]` replaces a body (unindented lines); keys outside the 12 go after them, in the order given.
 */
export function disciplinesSection(entries: Record<string, string> = {}): string {
  const body = (key: string) => entries[key] ?? (OWN_LIST[key] ? `dots: 0\n${OWN_LIST[key]}: []` : "dots: 0");
  const keys = [...DISCIPLINES, ...Object.keys(entries).filter((k) => !DISCIPLINES.includes(k))];
  return `disciplines:\n${keys.map((k) => `  ${k}:\n${indent(body(k))}\n`).join("")}`;
}

/** A blank character that opens with no warnings: a Thin-blood since 2.0. */
export function blankSheetText(name = "New character", clan = "Thin-blood"): string {
  return `sheet: ${FORMAT_APP}\nname: ${name}\nclan: ${clan}\n\n${disciplinesSection()}`;
}
