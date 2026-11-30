// Traces the clan PNGs in the git-ignored assets/dark-pack/clan-logos/ into single-colour SVGs in public/clan-art/.
// Run: node scripts/trace-clan-art.mjs  (needs the PNGs; see assets/dark-pack/README.md).
// The SVGs are shapes only (black on transparent): the app uses them as a stencil and fills them with the clan colour.
// Icons under 200 px (the old 30 px wiki ones) are enlarged 16x before tracing, so their fine detail is guessed;
// the large symbols from Paradox's WoD-Logos-and-Symbols pack trace cleanly.
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import potrace from "potrace";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "assets/dark-pack/clan-logos");
const out = path.join(root, "public/clan-art");
const metricsFile = path.join(root, "src/lib/clan-logo-metrics.json");
const ICON_SCALE = 16;
const LOGO_MAX_WIDTH = 2400;
const ICON_MAX_WIDTH = 1200;

const trace = (buffer, options) =>
  new Promise((resolve, reject) => potrace.trace(buffer, options, (err, svg) => (err ? reject(err) : resolve(svg))));

/** Crops to the artwork, flattens onto white and returns a greyscale PNG sized for tracing. */
async function prepare(file, isIcon) {
  const trimmed = await sharp(file).trim({ threshold: 1 }).toBuffer();
  const { width } = await sharp(trimmed).metadata();
  // Tiny icons (the 30 px wiki ones) are enlarged; large symbols from Paradox's pack are traced at up to 1200 px.
  const target = isIcon ? (width < 200 ? width * ICON_SCALE : Math.min(width, ICON_MAX_WIDTH)) : Math.min(width, LOGO_MAX_WIDTH);
  return sharp(trimmed)
    .resize({ width: target, kernel: isIcon ? "lanczos3" : "lanczos3" })
    .flatten({ background: "#ffffff" })
    .greyscale()
    .png()
    .toBuffer();
}

/**
 * Shape of a logo for the equal-letter-height rule: aspect (width / height) and body, the share of the height that
 * holds the middle 80% of the ink, which leaves out swashes and ornaments.
 */
async function measure(file) {
  const trimmed = await sharp(file).trim({ threshold: 1 }).toBuffer();
  const { data, info } = await sharp(trimmed).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const rows = new Array(info.height).fill(0);
  let ink = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x] > 127) {
        rows[y]++;
        ink++;
      }
    }
  }
  let acc = 0;
  let lo = 0;
  let hi = info.height - 1;
  for (let y = 0; y < info.height; y++) {
    acc += rows[y];
    if (acc < ink * 0.1) lo = y + 1;
    if (acc < ink * 0.9) hi = y + 1;
  }
  const round = (n) => Math.round(n * 1000) / 1000;
  return { aspect: round(info.width / info.height), body: round((hi - lo + 1) / info.height) };
}

/** potrace writes fixed width/height; keep only the viewBox so the SVG scales to its box. */
const scalable = (svg) => svg.replace(/<svg([^>]*)>/, (_, attrs) => `<svg${attrs.replace(/\s(width|height)="[^"]*"/g, "")}>`);

mkdirSync(out, { recursive: true });
const metrics = {};
const files = readdirSync(src).filter((f) => f.endsWith(".png")).sort();
for (const name of files) {
  const isIcon = name.endsWith("-icon.png");
  const png = await prepare(path.join(src, name), isIcon);
  const svg = await trace(png, {
    threshold: 128,
    turdSize: isIcon ? 40 : 8,
    optTolerance: 0.3,
    color: "#000",
    background: "transparent",
  });
  writeFileSync(path.join(out, name.replace(/\.png$/, ".svg")), scalable(svg) + "\n");
  if (!isIcon) metrics[name.replace(/-logo\.png$/, "")] = await measure(path.join(src, name));
  console.log(name, "->", name.replace(/\.png$/, ".svg"));
}
writeFileSync(metricsFile, JSON.stringify(metrics, null, 2) + "\n");
console.log("logo metrics ->", path.relative(root, metricsFile));
