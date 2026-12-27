import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SKILLS } from "@/lib/sheet/names";
import { SPECIALTIES_YAML } from "@/lib/specialties/data";
import { readSuggestions, suggestionsFor } from "@/lib/specialties/list";

describe("specialty suggestions (1.13)", () => {
  it("data.ts is the list's text (run npm run gen:specialties)", () =>
    expect(SPECIALTIES_YAML).toBe(readFileSync("docs/skill-specialties.yaml", "utf8").replace(/\r\n/g, "\n")));

  it("has every skill and nothing else", () => expect(Object.keys(readSuggestions(SPECIALTIES_YAML)).sort()).toEqual([...SKILLS].sort()));

  it("blank lines and blank skills are no suggestions", () =>
    expect(readSuggestions("athletics:\n  - \nbrawl:\ncraft:\n  - Sewing\n  - \n  - sewing\n")).toEqual({ athletics: [], brawl: [], craft: ["Sewing"] }));

  it("numbers and words YAML reads as something else stay as written", () =>
    expect(readSuggestions("occult:\n  - 1920\n  - Yes\n  - 1.50\n")).toEqual({ occult: ["1920", "Yes", "1.50"] }));

  it("says which skill is written wrong", () => {
    expect(() => readSuggestions("stealth:\n  -Shadowing\n")).toThrow('stealth: start each line with "- " and a space');
    expect(() => readSuggestions("stealth:\n  - Rome: ancient\n")).toThrow('stealth: put quotes around a line that has ": " in it');
    expect(() => readSuggestions("sneaking:\n  - Shadowing\n")).toThrow('"sneaking" isn\'t a skill');
  });

  it("leaves out what the sheet has, whatever the capitals", () => {
    const { left, listed } = suggestionsFor("craft", ["carpentry"]);
    expect(listed).toBe(true);
    expect(left.map((s) => s.label)).not.toContain("Carpentry");
  });

  it("an unknown skill has none listed", () => expect(suggestionsFor("sneaking", [])).toEqual({ left: [], listed: false }));

  it("an entry ending in (specific …) is finished by hand; any other is added as it stands", () => {
    const { left } = suggestionsFor("academics", []);
    expect(left.find((s) => s.label.startsWith("History ("))?.finish).toBe("History: ");
    expect(left.find((s) => s.label === "Research")?.finish).toBeNull();
  });
});
