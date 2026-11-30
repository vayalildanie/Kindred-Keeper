// Serves the static export in out/ the way a static host would, for `npm start` and the browser tests.
// Usage: node scripts/serve-out.mjs [port]  (default 3000). Honours NEXT_PUBLIC_BASE_PATH, like the build.
// sw.js is sent with no-cache headers, so a new worker always reaches installed apps.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");
const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
const port = Number(process.argv[2] ?? 3000);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
  ".woff2": "font/woff2",
};

function resolve(urlPath) {
  if (base && urlPath === base) return { redirect: base + "/" };
  if (!urlPath.startsWith(base + "/")) return null;
  const rel = decodeURIComponent(urlPath.slice(base.length));
  const file = path.join(out, rel);
  if (!file.startsWith(out)) return null; // no escaping the folder
  if (existsSync(file) && statSync(file).isFile()) return { file };
  if (existsSync(path.join(file, "index.html"))) return { file: path.join(file, "index.html") };
  if (existsSync(file + ".html")) return { file: file + ".html" };
  return null;
}

createServer((req, res) => {
  const urlPath = new URL(req.url ?? "/", "http://localhost").pathname;
  const hit = resolve(urlPath);
  if (hit?.redirect) {
    res.writeHead(301, { Location: hit.redirect }).end();
    return;
  }
  const file = hit?.file ?? path.join(out, "404.html");
  const headers = { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" };
  if (path.basename(file) === "sw.js") headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
  res.writeHead(hit ? 200 : 404, headers);
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving out/ at http://localhost:${port}${base}/`));
