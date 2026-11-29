// Inlines src/engine.js into each src/*.html (at the /*__ENGINE__*/ marker) and writes the
// self-contained result next to this script. Usage: node build.mjs [e1-console.html ...]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const here = new URL(".", import.meta.url);
const src = new URL("src/", here);
const engine = readFileSync(new URL("engine.js", src), "utf8");
const wanted = process.argv.slice(2);
const files = wanted.length ? wanted : readdirSync(src).filter((f) => f.endsWith(".html"));

for (const f of files) {
  const html = readFileSync(new URL(f, src), "utf8");
  if (!html.includes("/*__ENGINE__*/")) throw new Error(`${f}: missing /*__ENGINE__*/ marker`);
  const out = html.replace("/*__ENGINE__*/", () => engine);
  writeFileSync(new URL(f, here), out);
  console.log(`built ${f} (${(out.length / 1024).toFixed(1)} KB)`);
}
