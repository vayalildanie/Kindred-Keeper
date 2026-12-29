// The generated tests with a new seed and 10 times the cases (`npm run test:deep`), before a release.
// A script rather than `KK_DEEP=1 vitest …`, so it runs the same in PowerShell and Bash.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const files = readdirSync("tests/unit", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.test\.tsx?$/.test(f.name))
  .map((f) => join(f.parentPath, f.name).replaceAll("\\", "/"))
  .filter((f) => readFileSync(f, "utf8").includes("support/generated"));
console.log(`Deep run of ${files.length} files:\n  ${files.join("\n  ")}`);
const r = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", ...files], { stdio: "inherit", env: { ...process.env, KK_DEEP: "1" } });
process.exit(r.status ?? 1);
