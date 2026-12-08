import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { POWERS_YAML } from "@/lib/powers/data";
import { findEntry, powerList } from "@/lib/powers/list";
import { parseAmalgam, parsePrerequisite } from "@/lib/powers/prerequisite";
import { readSheet } from "@/lib/sheet/read";

const root = resolve(__dirname, "../../..");

describe("the power list in the app", () => {
  it("data.ts is the list's text (run npm run gen:powers)", () =>
    expect(POWERS_YAML).toBe(readFileSync(resolve(root, "data/powers/powers.yaml"), "utf8").replace(/\r\n/g, "\n")));

  it("finds Enduring Beasts under Fortitude with its amalgam", () =>
    expect(findEntry("Enduring Beasts")).toMatchObject({ discipline: "fortitude", level: 2, kind: "power", amalgam: "Animalism 1", approved: true }));

  it("marks entries from books not approved yet", () => expect(findEntry("Atavism")).toMatchObject({ approved: false }));

  it("names Oblivion's Sight exactly", () => {
    expect(findEntry("Oblivion's Sight")).not.toBeNull();
    expect(findEntry("Oblivion Sight")).toBeNull();
  });

  it("every prerequisite and amalgam names something real", () => {
    const bad = powerList().flatMap((e) => [
      ...(e.amalgam && !parseAmalgam(e.amalgam) ? [`${e.name}: ${e.amalgam}`] : []),
      ...(e.prerequisite
        ? parsePrerequisite(e.prerequisite)
            .flat()
            .flatMap((r) => (r.kind === "name" && !findEntry(r.name) ? [`${e.name}: ${r.name}`] : []))
        : []),
    ]);
    expect(bad).toEqual([]);
  });

  it("rituals, ceremonies and formulae carry their kind", () => {
    const kinds = (d: string) => new Set(powerList().filter((e) => e.discipline === d && e.kind !== "power").map((e) => e.kind));
    expect(kinds("oblivion")).toEqual(new Set(["ceremony"]));
    expect(kinds("blood_sorcery")).toEqual(new Set(["ritual"]));
    expect(kinds("thin_blood_alchemy")).toEqual(new Set(["formula"]));
  });

  it("every example character's powers and rites are in the list", () => {
    const dir = resolve(root, "templates/examples");
    const missing = readdirSync(dir)
      .filter((f) => f.endsWith(".yaml"))
      .flatMap((f) => {
        const r = readSheet(readFileSync(resolve(dir, f), "utf8"));
        if (!r.ok) return [`${f}: doesn't open`];
        return r.sheet.disciplines.flatMap((d) =>
          [...d.powers, ...d.rituals, ...d.ceremonies, ...d.formulae].filter((p) => !findEntry(p.name)).map((p) => `${f}: ${p.name}`),
        );
      });
    expect(missing).toEqual([]);
  });
});
