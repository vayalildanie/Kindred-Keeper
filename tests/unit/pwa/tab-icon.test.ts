// @vitest-environment node
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { faviconStyle } from "../../../scripts/icon-render.mjs";

describe("the browser tab icon", () => {
  it("uses the solid mark at tab sizes and the outline above", () => {
    expect([16, 32, 48].map(faviconStyle)).toEqual(["default", "default", "neon"]);
  });

  it("favicon.ico holds 16, 32 and 48px pictures, solid at 32", async () => {
    const ico = readFileSync("src/app/favicon.ico");
    const entries = [0, 1, 2].map((i) => 6 + 16 * i);
    expect(entries.map((e) => ico.readUInt8(e))).toEqual([16, 32, 48]);
    const [length, offset] = [ico.readUInt32LE(entries[1] + 8), ico.readUInt32LE(entries[1] + 12)];
    const { data, info } = await sharp(ico.subarray(offset, offset + length)).raw().toBuffer({ resolveWithObject: true });
    let lit = 0;
    for (let i = 0; i < data.length; i += info.channels) if (data[i] >= 0x90) lit++;
    expect(lit / (32 * 32)).toBeGreaterThan(0.1); // measured: outline 0.084, solid 0.114
  });
});
