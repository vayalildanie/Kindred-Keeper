import { describe, expect, it } from "vitest";
import { withHistory } from "@/lib/rules/history";
import { readSheet } from "@/lib/sheet/read";
import { as104 } from "../sheet/open";

const TEXT = as104("name: A\nclan: Brujah\n");
const at = (h: number, m: number) => new Date(2026, 10, 29, h, m).getTime();

describe("withHistory (v1.01 export option)", () => {
  it("appends the receipts, oldest first, as YAML comments", () => {
    const out = withHistory(TEXT, [
      { input: "rouse", text: "Rouse check: rolled 3. Hunger rises to 3", time: at(21, 5) },
      { input: "dex + stealth", text: "Success: 2 successes", time: at(21, 4) },
    ], at(21, 6));
    expect(out.startsWith(TEXT)).toBe(true);
    const tail = out.slice(TEXT.length).split("\n").filter(Boolean);
    expect(tail.every((l) => l.startsWith("#"))).toBe(true);
    expect(tail[0]).toMatch(/Roll history/);
    expect(tail[1]).toBe("# 21:04  dex + stealth  →  Success: 2 successes");
    expect(tail[2]).toBe("# 21:05  rouse  →  Rouse check: rolled 3. Hunger rises to 3");
  });

  it("still opens as the same character, even with a newline in a receipt and no final newline", () => {
    const out = withHistory(as104("name: A\nclan: Brujah"), [{ input: "x", text: "line one\nline two", time: at(9, 0) }], at(9, 1));
    const r = readSheet(out);
    expect(r.ok && r.sheet.name).toBe("A");
    expect(out).toContain("# 09:00  x  →  line one line two");
  });

  it("leaves the text alone when there is no history", () => {
    expect(withHistory(TEXT, [], at(1, 1))).toBe(TEXT);
  });
});
