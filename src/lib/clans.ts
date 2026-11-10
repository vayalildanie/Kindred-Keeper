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

const SURFACE = "#121318";
const ON_FILL = ["#ffffff", "#0b0c10"] as const;

function hex2(n: number): string {
  return Math.round(n).toString(16).padStart(2, "0");
}

/** Mixes `hex` toward white by `t` (0..1). */
function tint(hex: string, t: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v + (255 - v) * t);
  return `#${c.map(hex2).join("")}`;
}

/** The accent, lightened in 5% steps until it reaches 4.5:1 on the surface (for clan-coloured text). */
export function clanTextColour(accent: string, surface: string = SURFACE): string {
  for (let i = 0; i <= 20; i++) {
    const c = tint(accent, i / 20);
    if (contrastRatio(c, surface) >= 4.5) return c;
  }
  return "#ffffff";
}

/** White or near-black, whichever contrasts better on the clan fill (for labels on clan fills). */
export function clanFgColour(accent: string): (typeof ON_FILL)[number] {
  return contrastRatio(ON_FILL[0], accent) >= contrastRatio(ON_FILL[1], accent) ? ON_FILL[0] : ON_FILL[1];
}

function mapClans<T>(fn: (accent: string) => T): Record<ClanKey, T> {
  return Object.fromEntries(Object.entries(CLAN_ACCENTS).map(([k, v]) => [k, fn(v)])) as Record<ClanKey, T>;
}

export const CLAN_TEXT = mapClans((a) => clanTextColour(a));
export const CLAN_FG = mapClans(clanFgColour);
