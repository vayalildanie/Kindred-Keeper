// Traces the Discipline symbol PNGs in the git-ignored assets/dark-pack/disciplines/ into single-colour SVGs in
// public/discipline-art/. Run: node scripts/trace-discipline-art.mjs  (needs the PNGs; see assets/dark-pack/README.md).
// Each symbol is a white glyph and outline on a red diamond. Only the white parts are kept: the app uses the SVG as a
// mask and fills it with the clan colour, so the red fill drops out (Obfuscate, which has no glyph, becomes an empty
// diamond outline). The pack's Thaumaturgy symbol is saved as blood_sorcery.png.
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import potrace from "potrace";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "assets/dark-pack/disciplines");
const out = path.join(root, "public/discipline-art");
const SIZE = 600;

const trace = (buffer, options) =>
  new Promise((resolve, reject) => potrace.trace(buffer, options, (err, svg) => (err ? reject(err) : resolve(svg))));

/** A greyscale PNG where the symbol's white parts are black ink and everything else (red fill, transparency) white. */
async function whiteParts(file) {
  const { data, info } = await sharp(file)
    .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mono = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < mono.length; i++) {
    const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
    mono[i] = a > 128 && r > 200 && g > 200 && b > 200 ? 0 : 255;
  }
  return sharp(mono, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
}

/** potrace writes fixed width/height; keep only the viewBox so the SVG scales to its box. */
const scalable = (svg) => svg.replace(/<svg([^>]*)>/, (_, attrs) => `<svg${attrs.replace(/\s(width|height)="[^"]*"/g, "")}>`);

mkdirSync(out, { recursive: true });
for (const name of readdirSync(src).filter((f) => f.endsWith(".png")).sort()) {
  const svg = await trace(await whiteParts(path.join(src, name)), {
    threshold: 128,
    turdSize: 8,
    optTolerance: 0.3,
    color: "#000",
    background: "transparent",
  });
  writeFileSync(path.join(out, name.replace(/\.png$/, ".svg")), scalable(svg) + "\n");
  console.log(name, "->", name.replace(/\.png$/, ".svg"));
}
