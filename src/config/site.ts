/**
 * Single source of truth for owner details and credits.
 * Everything that shows who runs KindredKeeper (menu, About text, metadata)
 * reads from here. Change details in this file only.
 */

export const siteName = "KindredKeeper";
export const ownerName = "Daniel Vayalil";
export const ownerUrl = "https://github.com/vayalildanie";
export const repoUrl = "https://github.com/vayalildanie/kindredkeeper";
export const feedbackEmail = "danielvayalil@yahoo.com";

/** Ko-fi page. `null` hides the "Support on Ko-fi" menu item. */
export const kofiUrl: string | null = null;

/**
 * Public base URL, used as Next.js `metadataBase`.
 * TODO: set this (e.g. "https://kindredkeeper.app") once the Pi's domain exists.
 */
export const siteUrl: string | null = null;

/* ------------------------------------------------------------------------- */
/* CREDITS — keep these. Third-party wording below is copied verbatim; do not */
/* reword the Paradox/Dark Pack notice or the Progeny credit.                 */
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
  /** Progeny credit — verbatim. */
  progeny: {
    name: "Progeny",
    author: "Odin Matthias",
    url: "https://progeny.odin-matthias.de",
    text: "Character import/export uses the format from Progeny, the free V5 character creator by Odin Matthias — progeny.odin-matthias.de. Thanks to its author.",
  },
} as const satisfies Record<string, Credit>;
