import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { readSheet } from "@/lib/sheet/read";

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
  test("untouched template does not open (name and clan are blank) and says why", () => {
    const r = readSheet(tpl());
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toMatch(/name/);
  });
  test("template has no id and keeps the recommended order", () => {
    const t = tpl();
    expect(t).not.toMatch(/^\s*#?\s*id:/m);
    const order = ["name:", "clan:", "attributes:", "skills:", "specialties:", "disciplines:", "merits:", "backgrounds:", "flaws:", "convictions:", "tracking:"];
    const at = order.map((k) => t.search(new RegExp(`^#?\\s*${k}`, "m")));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  test("the guide's examples all open", () => {
    const md = readFileSync(join(APP, "docs/CHARACTER-FORMAT.md"), "utf8").replace(/\r\n/g, "\n");
    const blocks = [...md.matchAll(/```yaml\n([\s\S]*?)```/g)].map((m) => m[1]);
    expect(blocks.length).toBeGreaterThan(3);
    for (const b of blocks) {
      const t = /^name:/m.test(b) ? b : "name: X\nclan: Brujah\n" + b;
      const r = readSheet(t);
      expect(r.ok, b).toBe(true);
    }
  });
});
