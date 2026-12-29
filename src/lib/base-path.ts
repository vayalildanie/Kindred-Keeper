/**
 * The sub-path the site is served from: "" at the root (local dev, tests, kindred-keeper.dev), "/Kindred-Keeper" on GitHub Pages.
 * Set at build time with NEXT_PUBLIC_BASE_PATH (next.config.ts passes the same value to Next's `basePath`, which
 * covers Next's own links and scripts). Use withBase() for every other absolute URL: public files, the manifest,
 * the service worker.
 */
export function basePath(): string {
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
}

/** An absolute app path ("/sw.js") under the base path ("/Kindred-Keeper/sw.js"). */
export function withBase(path: string): string {
  return basePath() + path;
}
