// Draws the app's brush-stroke mark (`assets/logo/kindred-mark.png`, black on a light background) as a glowing
// blood-red icon on the app's near-black background. Shared by `make-icons.mjs` and the preview script.
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(root, "assets/logo/kindred-mark.png");
const BG = { r: 0x0b, g: 0x0c, b: 0x10, alpha: 1 };
const PAPER = 240; // grey levels at or above this are background in the source
const INK = 20; // at or below this is solid ink

/** The look: a maroon-leaning core, and two blurred halos (wide soft, tight bright) in the glow colour. */
export const STYLES = {
  default: { core: [0xa3, 0x16, 0x2c], glow: [0xc8, 0x1e, 0x3a], wide: [0.055, 0.7], tight: [0.014, 0.9] },
  deep: { core: [0x8a, 0x12, 0x26], glow: [0xc0, 0x1a, 0x36], wide: [0.065, 1], tight: [0.016, 1] },
  // Neon tube: only the edge is lit, the inside stays the background colour. `stroke` is the line's half-width as a share of the icon.
  neon: { core: [0xd2, 0x24, 0x40], glow: [0xc0, 0x1a, 0x36], wide: [0.05, 1], tight: [0.014, 1], stroke: 0.010 },
  bright: { core: [0xc0, 0x1c, 0x38], glow: [0xe0, 0x2a, 0x48], wide: [0.05, 0.65], tight: [0.012, 0.85] },
};

/** Which look a favicon picture gets: at tab size the neon outline turns to mush, so 16 and 32px use the solid mark. */
export const faviconStyle = (size) => (size <= 32 ? "default" : "neon");

/** The mark as a tight-cropped alpha mask: ink is opaque, the light background is exactly transparent. */
async function markAlpha() {
  const trimmed = await sharp(SOURCE).greyscale().trim({ threshold: 40 }).toBuffer();
  const { data, info } = await sharp(trimmed).raw().toBuffer({ resolveWithObject: true });
  const alpha = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < alpha.length; i++) {
    const v = data[i * info.channels];
    alpha[i] = Math.max(0, Math.min(255, Math.round(((PAPER - v) / (PAPER - INK)) * 255)));
  }
  return { alpha, width: info.width, height: info.height };
}

const mask = await markAlpha();

/** The mark's alpha fitted into a `box` square, as raw one-channel pixels. */
async function fittedAlpha(box) {
  const { data, info } = await sharp(mask.alpha, { raw: { width: mask.width, height: mask.height, channels: 1 } })
    .resize(box, box, { fit: "inside" })
    .extractChannel(0) // sharp writes grey raw pixels with 3 channels; keep one
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * A flat colour shape with the mark's alpha, fitted into a `box` square. With `stroke` (the line's half-width as a
 * share of `box`) only a thin line along the mark's edge is drawn and the inside stays empty: the alpha is blurred
 * and the pixels near its half-way level (the edge) are kept.
 */
async function tinted(color, box, stroke = 0) {
  let a = await fittedAlpha(box);
  let alpha = a.data;
  if (stroke > 0) {
    const half = Math.max(0.6, box * stroke);
    // The mark is cropped to its ink, so it touches the image edge: pad it first or the line breaks there.
    const pad = Math.ceil(half * 4);
    const padded = await sharp(a.data, { raw: { width: a.width, height: a.height, channels: 1 } })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#000000" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    a = { data: padded.data, width: a.width + 2 * pad, height: a.height + 2 * pad };
    const blurred = await sharp(a.data, { raw: { width: a.width, height: a.height, channels: padded.info.channels } })
      .blur(half * 1.4)
      .extractChannel(0)
      .raw()
      .toBuffer();
    alpha = Buffer.alloc(blurred.length);
    const band = 255 * 0.5; // how far from half-way still counts as the line: the line is a soft-edged ridge
    for (let i = 0; i < alpha.length; i++) alpha[i] = Math.round(255 * Math.max(0, 1 - Math.abs(blurred[i] - 127.5) / band) ** 2.2);
  }
  const rgba = Buffer.alloc(a.width * a.height * 4);
  for (let i = 0; i < alpha.length; i++) {
    rgba[i * 4] = color[0];
    rgba[i * 4 + 1] = color[1];
    rgba[i * 4 + 2] = color[2];
    rgba[i * 4 + 3] = alpha[i];
  }
  return sharp(rgba, { raw: { width: a.width, height: a.height, channels: 4 } }).png().toBuffer();
}

/** `fill` is the share of the canvas the mark's longer side occupies; `glow` 0 draws the mark without halos. */
export async function render(size, fill, style = STYLES.default, glow = 1) {
  const box = Math.round(size * fill);
  const place = async (img) => {
    let m = await sharp(img).metadata();
    if (m.width > size || m.height > size) {
      // the line's padding can be larger than a small icon: trim the empty edge back to the canvas
      const w = Math.min(m.width, size);
      const h = Math.min(m.height, size);
      img = await sharp(img).extract({ left: Math.floor((m.width - w) / 2), top: Math.floor((m.height - h) / 2), width: w, height: h }).png().toBuffer();
      m = await sharp(img).metadata();
    }
    return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: img, left: Math.round((size - m.width) / 2), top: Math.round((size - m.height) / 2) }])
      .png()
      .toBuffer();
  };
  const layers = [];
  if (glow > 0) {
    const shape = await place(await tinted(style.glow, box, style.stroke));
    for (const [sigma, strength] of [style.wide, style.tight]) {
      // blur, then lift the alpha so the halo reads on a dark ground
      const blurred = sharp(shape).blur(Math.max(0.3, size * sigma));
      layers.push({ input: await blurred.linear([1, 1, 1, Math.min(2, strength * glow * 1.6)], [0, 0, 0, 0]).png().toBuffer() });
    }
  }
  layers.push({ input: await place(await tinted(style.core, box, style.stroke)) });
  return sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite(layers)
    .png({ compressionLevel: 9 })
    .toBuffer();
}
