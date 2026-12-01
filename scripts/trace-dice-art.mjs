// Traces the dice-symbol PNGs in the git-ignored assets/dark-pack/dice/ into single-colour SVGs in public/dice-art/.
// Run: node scripts/trace-dice-art.mjs  (needs the PNGs; see assets/dark-pack/README.md).
// The SVGs are shapes only (black on transparent): the app uses them as a mask and fills them white or red.
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import potrace from "potrace";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "assets/dark-pack/dice");
const out = path.join(root, "public/dice-art");
const MAX_WIDTH = 800;

const trace = (buffer, options) =>
  new Promise((resolve, reject) => potrace.trace(buffer, options, (err, svg) => (err ? reject(err) : resolve(svg))));

/** Crops to the symbol, flattens onto white and returns a greyscale PNG; the pack's red (#c03f3f) is dark enough to trace. */
async function prepare(file) {
  const trimmed = await sharp(file).trim({ threshold: 1 }).toBuffer();
  const { width } = await sharp(trimmed).metadata();
  return sharp(trimmed)
    .resize({ width: Math.min(width, MAX_WIDTH), kernel: "lanczos3" })
    .flatten({ background: "#ffffff" })
    .greyscale()
    .png()
    .toBuffer();
}

/** potrace writes fixed width/height; keep only the viewBox so the SVG scales to its box. */
const scalable = (svg) => svg.replace(/<svg([^>]*)>/, (_, attrs) => `<svg${attrs.replace(/\s(width|height)="[^"]*"/g, "")}>`);

mkdirSync(out, { recursive: true });
for (const name of readdirSync(src).filter((f) => f.endsWith(".png")).sort()) {
  const svg = await trace(await prepare(path.join(src, name)), {
    threshold: 160,
    turdSize: 8,
    optTolerance: 0.3,
    color: "#000",
    background: "transparent",
  });
  writeFileSync(path.join(out, name.replace(/\.png$/, ".svg")), scalable(svg) + "\n");
  console.log(name, "->", name.replace(/\.png$/, ".svg"));
}
