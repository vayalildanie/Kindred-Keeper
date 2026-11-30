import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CREDITS } from "@/config/site";

const root = process.cwd();

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("the Progeny format is retired", () => {
  it.each(["src/lib/progeny", "schema/fixtures", "schema/progeny.schema.json", "src/lib/storage/characters.ts", "scripts/gen-types.ts"])(
    "%s is gone",
    (p) => expect(existsSync(join(root, p))).toBe(false),
  );

  it("no source file mentions it", () => {
    const hits = files(join(root, "src")).filter((f) => /progeny/i.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });

  it("the credits no longer claim the Progeny format", () => {
    expect(Object.keys(CREDITS)).not.toContain("progeny");
  });

  it("the guide ends with the Dark Pack notice verbatim", () => {
    const guide = readFileSync(join(root, "docs/CHARACTER-FORMAT.md"), "utf8").replace(/\r\n/g, "\n");
    expect(guide).toContain(CREDITS.darkPack.text);
  });
});
