// Generates the app icons from Lucide's `droplet` path (ISC licence): a blood drop in #c81e3a on #0b0c10.
// Original artwork; nothing comes from the reference app. Run with `npm run icons`.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/icons");
const DROPLET = "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z";
const BG = "#0b0c10";
const FG = "#c81e3a";

/** `fill` is the share of the canvas the drop's 24-unit box occupies; maskable icons keep it inside the safe zone. */
function svg(size, fill) {
  const scale = (size * fill) / 24;
  const offset = (size - 24 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${BG}"/>
<path transform="translate(${offset} ${offset}) scale(${scale})" d="${DROPLET}" fill="${FG}"/>
</svg>`;
}

const png = (size, fill) => sharp(Buffer.from(svg(size, fill))).png({ compressionLevel: 9 }).toBuffer();

mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, "icon-192.png"), await png(192, 0.7));
writeFileSync(path.join(out, "icon-512.png"), await png(512, 0.7));
writeFileSync(path.join(out, "icon-maskable-512.png"), await png(512, 0.5)); // inside the 80% safe circle
writeFileSync(path.join(out, "apple-touch-icon-180.png"), await png(180, 0.7));

// favicon.ico: one 32x32 PNG wrapped in an ICO container.
const fav = await png(32, 0.8);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // image count
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(fav.length, 14); // image size
header.writeUInt32LE(22, 18); // image offset
writeFileSync(path.join(root, "src/app/favicon.ico"), Buffer.concat([header, fav]));
console.log("icons written to public/icons and src/app/favicon.ico");
