// Writes public/sw.js from scripts/sw.template.js after `next build`: the cache name carries the build id and
// the precache list is the shell, icons and every file Next emitted under .next/static.
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const toUrl = (base, prefix, file) => prefix + path.relative(base, file).split(path.sep).join("/");

export function precacheList() {
  const staticDir = path.join(root, ".next/static");
  const iconsDir = path.join(root, "public/icons");
  const urls = ["/", "/manifest.webmanifest", "/favicon.ico"];
  if (existsSync(iconsDir)) urls.push(...walk(iconsDir).map((f) => toUrl(path.join(root, "public"), "/", f)));
  // Clan badge symbols are small and shown on every page; the larger logos are cached when first used.
  const clanArtDir = path.join(root, "public/clan-art");
  if (existsSync(clanArtDir)) {
    urls.push(...walk(clanArtDir).filter((f) => f.endsWith("-icon.svg")).map((f) => toUrl(path.join(root, "public"), "/", f)));
  }
  urls.push(...walk(staticDir).filter((f) => !f.endsWith(".map")).map((f) => toUrl(staticDir, "/_next/static/", f)));
  return [...new Set(urls)].sort();
}

export function renderWorker(buildId, urls) {
  const template = readFileSync(path.join(root, "scripts/sw.template.js"), "utf8");
  return template.replace("__BUILD_ID__", buildId).replace("__PRECACHE__", JSON.stringify(urls, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const buildId = readFileSync(path.join(root, ".next/BUILD_ID"), "utf8").trim();
  const urls = precacheList();
  writeFileSync(path.join(root, "public/sw.js"), renderWorker(buildId, urls));
  console.log(`public/sw.js written: ${urls.length} precached URLs, cache kk-${buildId}`);
}
