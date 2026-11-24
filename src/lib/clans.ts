export const CLAN_ACCENTS = {
  brujah: "#ff5a36",
  gangrel: "#6fae4a",
  malkavian: "#8a5cd0",
  nosferatu: "#8a9a4e",
  toreador: "#e0518f",
  tremere: "#c81e3a",
  ventrue: "#3b74d6",
  "banu-haqim": "#c9a13a",
  hecata: "#5fae8f",
  lasombra: "#6c7a9e",
  ministry: "#9c6b3a",
  ravnos: "#d97b2e",
  salubri: "#d6d2a0",
  tzimisce: "#9e5a5a",
  caitiff: "#d9dbe0",
  "thin-blood": "#f2f1ee",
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

// ---------------------------------------------------------------------------------------
// Visual style (gothic | noir) x clan colour. Derived, never typed by hand, and resolved in
// CSS only: scripts/gen-clan-css.ts writes the results into globals.css, and a unit test keeps
// the two in sync. The document's `theme` field is the style; the clan comes from `clan`.
// ---------------------------------------------------------------------------------------

export const CLAN_STYLES = ["gothic", "noir"] as const;
export type ClanStyle = (typeof CLAN_STYLES)[number];

/** Page background of each style (the gothic one also has a faint crimson glow in the look). */
export const STYLE_BACKGROUND = { gothic: "#0a0a0d", noir: "#101216" } as const satisfies Record<ClanStyle, string>;

/** The lightest panel clan colours sit on; meeting contrast here means meeting it on every darker surface. */
export const LIGHTEST_PANEL = "#15161c";

/** `noir` unless the document explicitly asks for `gothic`; legacy `clan-*` themes read as noir. */
export function styleOf(theme: string | null | undefined): ClanStyle {
  return theme === "gothic" ? "gothic" : "noir";
}

export type ClanStyleColours = {
  /** Clan seal / glyph colour, >= 3:1 on the lightest panel. */
  icon: string;
  /** Clan-coloured text, >= 4.5:1 on the lightest panel. */
  text: string;
  /** Filled pip and filled tracker box (same as `icon`). */
  pip: string;
  /** Pip outline; decorative, the fill carries the meaning. */
  pipBorder: string;
  /** CSS box-shadow for filled pips: a soft glow in gothic, none in noir. */
  glow: string;
};

function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgbOf(a);
  const [br, bg, bb] = rgbOf(b);
  return `#${hex2(ar + (br - ar) * t)}${hex2(ag + (bg - ag) * t)}${hex2(ab + (bb - ab) * t)}`;
}

function grey(hex: string): string {
  const [r, g, b] = rgbOf(hex);
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  return `#${hex2(l)}${hex2(l)}${hex2(l)}`;
}

/** Lightens `hex` in 5% steps toward white until it reaches `min`:1 on `surface`. */
function liftTo(hex: string, surface: string, min: number): string {
  for (let i = 0; i <= 20; i++) {
    const c = tint(hex, i / 20);
    if (contrastRatio(c, surface) >= min) return c;
  }
  return "#ffffff";
}

export function deriveClanStyle(accent: string, style: ClanStyle): ClanStyleColours {
  if (style === "gothic") {
    const icon = liftTo(accent, LIGHTEST_PANEL, 3);
    return {
      icon,
      text: liftTo(accent, LIGHTEST_PANEL, 4.5),
      pip: icon,
      pipBorder: mix(icon, "#000000", 0.28),
      glow: `0 0 4px ${icon}99`,
    };
  }
  const base = mix(accent, grey(accent), 0.3); // noir: 30% desaturated
  const icon = liftTo(base, LIGHTEST_PANEL, 3.2);
  return {
    icon,
    text: liftTo(base, LIGHTEST_PANEL, 4.5),
    pip: icon,
    pipBorder: mix(icon, "#565b64", 0.5),
    glow: "none",
  };
}

export const CLAN_PALETTE = mapClans((accent) => ({
  accent,
  gothic: deriveClanStyle(accent, "gothic"),
  noir: deriveClanStyle(accent, "noir"),
}));

function labOf(hex: string): [number, number, number] {
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [r, g, b] = rgbOf(hex).map(channel);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIE76 colour distance. Below about 15 two colours are easy to confuse. */
export function colourDistance(a: string, b: string): number {
  const [l1, a1, b1] = labOf(a);
  const [l2, a2, b2] = labOf(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
