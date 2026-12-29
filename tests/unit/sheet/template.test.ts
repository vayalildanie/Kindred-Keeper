import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { specialtyLimit } from "@/lib/sheet/limits";
import { DISCIPLINES } from "@/lib/sheet/names";
import { readSheet } from "@/lib/sheet/read";
import { sheetText } from "./open";

const APP = join(__dirname, "../../..");
const tpl = () => readFileSync(join(APP, "templates/character.yaml"), "utf8");

describe("template and guide", () => {
  test("the Dracula sample opens with no warnings and every tracked value set", () => {
    const r = readSheet(readFileSync(join(APP, "templates/examples/dracula.yaml"), "utf8"));
    expect(r.ok && r.warnings).toEqual([]);
    if (!r.ok) return;
    expect(r.sheet.name).toBe("Dracula");
    expect(r.sheet.tracking.id).toBe("kk-21f529");
    expect(r.sheet.tracking.willpower).toMatchObject({ max: 5, superficial: 2, aggravated: 0 });
  });
  test("template with name and clan filled opens with no warnings", () => {
    const r = readSheet(tpl().replace(/^name:.*$/m, "name: Test").replace(/^clan:.*$/m, "clan: Brujah"));
    expect(r.ok && r.warnings).toEqual([]);
  });
  test.each(["dracula", "dracula-xp-test"])("%s has the specialty its predator type gives (2.0)", (name) => {
    const r = readSheet(readFileSync(join(APP, `templates/examples/${name}.yaml`), "utf8"));
    expect(r.ok && r.sheet.specialties.persuasion).toEqual(["Seduction"]);
    expect(r.ok && r.warnings.map((w) => w.code)).not.toContain("predator-specialty");
  });
  test("following its own example, a Siren with Seduction under Persuasion, opens with no notes (2.0)", () => {
    const filled = tpl()
      .replace(/^name:.*$/m, "name: Test")
      .replace(/^clan:.*$/m, "clan: Brujah")
      .replace(/^predator_type:.*$/m, "predator_type: Siren")
      .replace(/^  persuasion:.*$/m, "  persuasion: 1")
      .replace("  # persuasion: [Seduction]", "  persuasion: [Seduction]");
    const r = readSheet(filled);
    expect(r.ok && [r.sheet.predatorType, r.sheet.specialties, r.warnings]).toEqual(["Siren", { persuasion: ["Seduction"] }, []]);
  });
  test("untouched template does not open (name and clan are blank) and says why", () => {
    const r = readSheet(tpl());
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toMatch(/name/);
  });
  test("template has no id and keeps the recommended order", () => {
    const t = tpl();
    expect(t).not.toMatch(/^\s*#?\s*id:/m);
    const order = ["sheet:", "name:", "clan:", "attributes:", "skills:", "specialties:", "disciplines:", "merits:", "backgrounds:", "flaws:", "convictions:", "tracking:"];
    const at = order.map((k) => t.search(new RegExp(`^#?\\s*${k}`, "m")));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  test.each([
    ["template", "templates/character.yaml", "2.0"],
    ["public template", "public/character-template.yaml", "2.0"],
    ["Dracula", "templates/examples/dracula.yaml", "1.05"],
  ])("the %s starts with sheet: %s and lists all 12 Disciplines", (_, f, ver) => {
    const t = readFileSync(join(APP, f), "utf8");
    expect(t).toMatch(new RegExp(`^sheet: ${ver.replace(".", "\\.")}(\\s|$)`, "m"));
    for (const k of DISCIPLINES) expect(t, k).toMatch(new RegExp(`^  ${k}:[^\\n]*\\r?\\n    dots: `, "m"));
  });
  test("the template lists every Discipline at dots: 0", () => {
    for (const k of DISCIPLINES) expect(tpl(), k).toMatch(new RegExp(`^  ${k}:\\r?\\n    dots: 0\\r?$`, "m"));
  });
  test("the guide's examples all open", () => {
    const md = readFileSync(join(APP, "docs/CHARACTER-FORMAT.md"), "utf8").replace(/\r\n/g, "\n");
    const blocks = [...md.matchAll(/```yaml\n([\s\S]*?)```/g)].map((m) => m[1]);
    expect(blocks.length).toBeGreaterThan(3);
    for (const b of blocks) {
      // Guide examples show a few Disciplines; the rest are filled in at 0, as a real file lists them.
      const missing = DISCIPLINES.filter((k) => /^disciplines:/m.test(b) && !new RegExp(`^  ${k}:`, "m").test(b));
      const filled = b.replace(/^disciplines:.*\n/m, (h) => h + missing.map((k) => `  ${k}:\n    dots: 0\n`).join(""));
      const t = /^name:/m.test(b) ? b : sheetText(filled, "Brujah", "X");
      const r = readSheet(t);
      expect(r.ok, b).toBe(true);
    }
  });
});

describe("templates/examples/danny-v.yaml: a thin-blood (1.14)", () => {
  const read = () => {
    const r = readSheet(readFileSync("templates/examples/danny-v.yaml", "utf8"));
    if (!r.ok) throw new Error(r.error.message);
    return r;
  };
  test("opens with no notes, as a new character every time", () => {
    const { sheet, warnings } = read();
    expect(warnings).toEqual([]);
    expect(sheet).toMatchObject({ clan: { kind: "thin-blood" }, generation: 15, bloodPotency: 0, predatorType: null });
    expect(sheet.tracking.id).toBeNull();
    expect(sheet.tracking.experience).toEqual({ earned: 90, spent: 37 });
  });
  test("has Alchemy 3 with five formulae, and specialties within the limits", () => {
    const { sheet } = read();
    const alchemy = sheet.disciplines.find((d) => d.key === "thin_blood_alchemy")!;
    expect(alchemy).toMatchObject({ dots: 3, method: "Athanor Corporis" });
    expect(alchemy.formulae.map((f) => [f.name, f.level])).toEqual([["Far Reach", 1], ["Haze", 1], ["Envelop", 2], ["Defractionate", 3], ["Profane Hieros Gamos", 3]]);
    for (const [skill, names] of Object.entries(sheet.specialties)) expect(names.length).toBeLessThanOrEqual(specialtyLimit(skill, sheet.skills[skill]));
    expect([...sheet.merits, ...sheet.flaws].map((a) => [a.dots, a.from])).toEqual(Array(4).fill([1, "thin_blood"]));
  });
});
