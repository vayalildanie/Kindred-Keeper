/**
 * Clan art traced by scripts/trace-clan-art.mjs into public/clan-art/. Logos are sized by the equal-letter-height
 * rule: every clan's letter body (src/lib/clan-logo-metrics.json, written by the same script) gets the same height,
 * so short names like Brujah stay short instead of growing bigger letters.
 */
import { withBase } from "./base-path";
import metrics from "./clan-logo-metrics.json";

export interface LogoMetrics {
  /** width / height of the cropped logo */
  aspect: number;
  /** share of the height holding the middle 80% of the ink (the letters, not the swashes) */
  body: number;
}

export interface LogoSizeOptions {
  letterHeight?: number;
  maxLength?: number;
}

/** Width and height in px so the letter body is letterHeight tall, shrunk to fit maxLength if needed. */
export function logoSize(m: LogoMetrics, { letterHeight = 28, maxLength = 260 }: LogoSizeOptions = {}) {
  let height = letterHeight / m.body;
  let width = height * m.aspect;
  if (width > maxLength) {
    height = maxLength / m.aspect;
    width = maxLength;
  }
  return { width, height };
}

const LOGOS: Record<string, LogoMetrics> = metrics;

/** The traced logo for a clan key (e.g. "thin_blood"), or null for a clan without one. */
export function clanLogo(clanKey: string | null): { url: string; width: number; height: number } | null {
  if (clanKey === null || !Object.hasOwn(LOGOS, clanKey)) return null;
  return { url: withBase(`/clan-art/${clanKey}-logo.svg`), ...logoSize(LOGOS[clanKey]) };
}
