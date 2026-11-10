export const CLAN_ACCENTS = {
  brujah: "#e2402f",
  gangrel: "#6fae4a",
  malkavian: "#8a5cd0",
  nosferatu: "#8a9a4e",
  toreador: "#e0518f",
  tremere: "#c81e3a",
  ventrue: "#3b74d6",
  "banu-haqim": "#c9a13a",
  hecata: "#5fae8f",
  lasombra: "#6c7a9e",
  ministry: "#b58f2e",
  ravnos: "#d97b2e",
  salubri: "#c7a94a",
  tzimisce: "#9e5a5a",
  caitiff: "#8a8f98",
  "thin-blood": "#aab2ba",
} as const satisfies Record<string, string>;

export type ClanKey = keyof typeof CLAN_ACCENTS;

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

/** WCAG 2 contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
