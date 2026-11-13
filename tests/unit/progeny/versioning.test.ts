// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, SUPPORTED_VERSIONS } from "@/lib/progeny/version";
import { generate } from "../../../scripts/gen-types";

const root = path.resolve(__dirname, "../../..");
const lf = (s: string) => s.replace(/\r\n/g, "\n");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("progeny version source", () => {
  const schema = JSON.parse(
    readFileSync(path.join(root, "schema/progeny.schema.json"), "utf8"),
  );
  const versionJson = JSON.parse(
    readFileSync(path.join(root, "schema/version.json"), "utf8"),
  );

  it("CURRENT_VERSION matches schema/version.json and the schema const", () => {
    expect(CURRENT_VERSION).toBe(versionJson.current);
    expect(CURRENT_VERSION).toBe(schema.properties.version.const);
  });

  it("SUPPORTED_VERSIONS lists legacy versions then current", () => {
    expect(SUPPORTED_VERSIONS).toEqual([
      11,
      "progeny_1.0.0",
      "progeny_1.0.1",
      CURRENT_VERSION,
    ]);
  });

  it("no hard-coded progeny version literals in src outside migrate.ts", () => {
    const files = walk(path.join(root, "src")).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    const allowed = path.join(root, "src/lib/progeny/migrate.ts");
    const offenders = files.filter(
      (f) => f !== allowed && /progeny_\d+\.\d+\.\d+/.test(readFileSync(f, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("types.generated.ts is fresh", async () => {
    const fresh = await generate();
    const committed = readFileSync(
      path.join(root, "src/lib/progeny/types.generated.ts"),
      "utf8",
    );
    expect(lf(committed)).toBe(lf(fresh));
  });
});
