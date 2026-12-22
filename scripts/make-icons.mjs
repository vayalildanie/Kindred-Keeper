// Generates the app icons from the owner's brush-stroke mark (`assets/logo/kindred-mark.png`) as a glowing
// maroon-red mark on #0b0c10 (the drawing is in `icon-render.mjs`). Run with `npm run icons`.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { faviconStyle, render, STYLES } from "./icon-render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/icons");
const STYLE = STYLES.neon;

mkdirSync(out, { recursive: true });
// `fill` is the share of the canvas the mark's longer side occupies; the glow needs room, so it is smaller than a flat mark.
writeFileSync(path.join(out, "icon-192.png"), await render(192, 0.66, STYLE));
writeFileSync(path.join(out, "icon-512.png"), await render(512, 0.66, STYLE));
writeFileSync(path.join(out, "icon-maskable-512.png"), await render(512, 0.52, STYLE)); // inside the 80% safe circle
writeFileSync(path.join(out, "apple-touch-icon-180.png"), await render(180, 0.66, STYLE));

// favicon.ico: 16, 32 and 48 px PNGs in one ICO container. Small sizes get a lighter glow, a bigger mark and
// the solid look.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => render(s, 0.86, STYLES[faviconStyle(s)], s < 32 ? 0.35 : 0.6)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4); // image count
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e); // width
  header.writeUInt8(s, e + 1); // height
  header.writeUInt16LE(1, e + 4); // colour planes
  header.writeUInt16LE(32, e + 6); // bits per pixel
  header.writeUInt32LE(images[i].length, e + 8); // image size
  header.writeUInt32LE(offset, e + 12); // image offset
  offset += images[i].length;
});
writeFileSync(path.join(root, "src/app/favicon.ico"), Buffer.concat([header, ...images]));
console.log("icons written to public/icons and src/app/favicon.ico");
