import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile, type Options } from "json-schema-to-typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const GENERATOR_OPTIONS: Partial<Options> = {
  bannerComment:
    "/**\n * GENERATED FILE - DO NOT EDIT.\n * Source: schema/progeny.schema.json. Regenerate with `npm run gen:types`.\n */",
  additionalProperties: true,
  format: false,
};

export async function generate(): Promise<string> {
  const schema = JSON.parse(
    readFileSync(path.join(root, "schema/progeny.schema.json"), "utf8"),
  );
  const out = await compile(schema, "ProgenyDocument", {
    ...GENERATOR_OPTIONS,
    cwd: path.join(root, "schema"),
  });
  // The version literal lives only in schema/version.json (see CURRENT_VERSION);
  // widen it so no version string is hard-coded under src/.
  return out.replace(/"progeny_\d+\.\d+\.\d+"/g, "string");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generate().then((out) => {
    writeFileSync(path.join(root, "src/lib/progeny/types.generated.ts"), out);
  });
}
