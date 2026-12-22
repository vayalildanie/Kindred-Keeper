// Writes out/sw.js from scripts/sw.template.js after `next build` (static export to out/). The cache name carries
// the build id; the precache list is the shell, icons, the 16 badge symbols and every built static asset, all
// under the base path (NEXT_PUBLIC_BASE_PATH, "/Kindred-Keeper" on GitHub Pages, "" at the root).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Precache URLs for the exported site in `outDir`, prefixed with `base`. */
export function precacheList(outDir, base) {
  const rel = (f) => "/" + path.relative(outDir, f).split(path.sep).join("/");
  const inDir = (sub, keep) => {
    const dir = path.join(outDir, sub);
    return existsSync(dir) ? walk(dir).map(rel).filter(keep) : [];
  };
  const urls = [
    "/",
    ...["/manifest.webmanifest", "/favicon.ico"].filter((u) => existsSync(path.join(outDir, u))),
    ...inDir("icons", () => true),
    // Badge symbols are small and shown on every page; the larger logos are cached when first used.
    ...inDir("clan-art", (u) => u.endsWith("-icon.svg")),
    // The Dark Pack logo sits beside the notice on More; it must show offline too.
    ...inDir("dark-pack", (u) => u.endsWith(".webp")),
    // Dice symbols are tiny and every roll can show them, so they must work offline.
    ...inDir("dice-art", (u) => u.endsWith(".svg")),
    // Discipline symbols (about 25 KB for all 12) light up Powers; without them offline the cards lose their symbols.
    ...inDir("discipline-art", (u) => u.endsWith(".svg")),
    ...inDir("_next/static", (u) => !u.endsWith(".map")),
  ];
  return [...new Set(urls)].map((u) => base + u).sort();
}

/**
 * Whether the page's HTML links a tab icon at the site's own address. Next.js links src/app/favicon.ico by itself only
 * at the root, so under a base path the link has to come from the page's metadata (src/app/layout.tsx).
 */
export function linksFavicon(html, base) {
  const icons = (html.match(/<link\b[^>]*>/g) ?? []).filter((tag) => /\brel="(?:shortcut )?icon"/.test(tag));
  return icons.some((tag) => /\bhref="([^"?#]*)/.exec(tag)?.[1] === `${base}/favicon.ico`);
}

export function renderWorker(buildId, urls, base) {
  const template = readFileSync(path.join(root, "scripts/sw.template.js"), "utf8");
  return template
    .replace("__BUILD_ID__", buildId)
    .replace("__BASE__", base)
    .replace("__PRECACHE__", JSON.stringify(urls, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = path.join(root, "out");
  const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
  const buildId = readFileSync(path.join(root, ".next/BUILD_ID"), "utf8").trim();
  if (!linksFavicon(readFileSync(path.join(outDir, "index.html"), "utf8"), base)) {
    throw new Error(`out/index.html has no tab icon link at ${base}/favicon.ico`);
  }
  const urls = precacheList(outDir, base);
  writeFileSync(path.join(outDir, "sw.js"), renderWorker(buildId, urls, base));
  // GitHub Pages runs Jekyll on plain uploads, which hides folders starting with "_" (like _next).
  writeFileSync(path.join(outDir, ".nojekyll"), "");
  console.log(`out/sw.js written: ${urls.length} precached URLs, cache kk-${buildId}, base "${base || "/"}"`);
}
