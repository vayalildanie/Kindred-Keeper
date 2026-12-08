import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// The site is a static export (out/): no server code, so any static host works. On GitHub Pages it lives under
// /Kindred-Keeper, set at build time with NEXT_PUBLIC_BASE_PATH (see src/lib/base-path.ts); locally it's the root.
// Static export ignores `headers()`, so the "never cache sw.js" rule lives in the host (scripts/serve-out.mjs here;
// GitHub Pages already serves files with a short cache time).
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "") || undefined;
const root = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  reactCompiler: true,
  turbopack: { root },
};

export default nextConfig;
