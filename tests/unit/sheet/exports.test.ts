// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exportCases } from "../../../scripts/sheet-exports";
import { openSheet } from "../../support/samples";

const DIR = "schema/sheet-exports";
const read = (name: string, file: string) => readFileSync(`${DIR}/${name}/${file}`, "utf8").replace(/\r\n/g, "\n");
const cases = exportCases();

describe("the exports the Python reader checks are what the app writes today", () => {
  it("no more and no fewer", () => expect(readdirSync(DIR).sort()).toEqual(cases.map((c) => c.name).sort()));

  // After a change on purpose: npx tsx scripts/sheet-exports.ts --write, then read the difference.
  it.each(cases)("$name", ({ name, text }) => {
    expect(read(name, "input.yaml")).toBe(text);
    expect(JSON.parse(read(name, "expected.json"))).toEqual(JSON.parse(JSON.stringify(openSheet(text))));
    expect(openSheet(text).receipts.length).toBeGreaterThan(6);
  });
});
