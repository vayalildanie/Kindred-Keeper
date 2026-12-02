/** The app version shown on More, and the credits (third-party wording kept verbatim). */
import format from "@/lib/sheet/data/format.json";

/**
 * Shown on More; the same number the character format uses (`src/lib/sheet/data/format.json`). 1.04: the sheet: line
 * and a complete Disciplines section. 1.03: dice symbols, one receipt open at a time (tap to open another), one undo history (taps
 * included; Willpower receipts name their roll), `mend agg`, `rest agg`, `remorse`, `;` to chain commands.
 */
export const APP_VERSION: string = format.app;

/* ------------------------------------------------------------------------- */
/* CREDITS — keep these. Third-party wording below is copied verbatim; do not */
/* reword the Paradox/Dark Pack notice.                                       */
/* ------------------------------------------------------------------------- */

export interface Credit {
  readonly name: string;
  readonly author: string;
  readonly url: string;
  readonly text: string;
}

export const CREDITS = {
  /** Design inspiration. cdarkmoon asked for an inspiration credit only: no e-mail or Ko-fi links. */
  inspiration: {
    name: "sanguinesheet.app",
    author: "cdarkmoon",
    url: "https://sanguinesheet.app",
    text: "Inspired by sanguinesheet.app by cdarkmoon.",
  },
  /** Project scaffold, MIT licensed (see LICENSE). */
  template: {
    name: "ai-website-cloner-template",
    author: "JCodesMore",
    url: "https://github.com/JCodesMore/ai-website-cloner-template",
    text: "Built from ai-website-cloner-template by JCodesMore (MIT License).",
  },
  /** Paradox Interactive / Dark Pack notice — verbatim. */
  darkPack: {
    name: "World of Darkness Dark Pack",
    author: "Paradox Interactive AB",
    url: "https://www.worldofdarkness.com/dark-pack",
    text:
      "Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit worldofdarkness.com.\n\n" +
      "This app is not published, endorsed, or specifically approved by Paradox Interactive. For more about the World of Darkness fan content policy visit worldofdarkness.com/dark-pack.",
  },
} as const satisfies Record<string, Credit>;
