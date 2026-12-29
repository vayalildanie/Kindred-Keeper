/**
 * Breaks one rule at a time and checks that a test notices (`npm run test:breaks`, before a release). It works in
 * three copies under .breaks/, never in the project's own files, and removes them at the end.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BREAKS } from "../tests/breaks/breaks";

const ROOT = ".breaks";
const COPIES = 3;
const NEEDED = ["src", "tests", "schema", "templates", "docs", "data", "scripts", "public", "package.json", "tsconfig.json", "vitest.config.mts", "vitest.setup.ts"];
const running = new Set<ChildProcess>();
const clean = () => rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

function vitest(cwd: string, tests: readonly string[], extra: string[]): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, ["../../node_modules/vitest/vitest.mjs", "run", ...tests, "--maxWorkers", "2", ...extra], { cwd });
    running.add(p);
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => {
      running.delete(p);
      resolve({ code, out });
    });
  });
}

process.on("SIGINT", () => {
  for (const p of running) p.kill();
  clean();
  process.exit(130);
});

async function main() {
  clean();
  let next = 0;
  const bad: string[] = [];
  await Promise.all(
    Array.from({ length: COPIES }, async (_, n) => {
      const dir = join(ROOT, String(n));
      mkdirSync(dir, { recursive: true });
      for (const f of NEEDED) cpSync(f, join(dir, f), { recursive: true });
      // An unbroken copy must pass, or a failure below would prove nothing.
      const whole = await vitest(dir, [...new Set(BREAKS.flatMap((b) => b.tests))], []);
      if (whole.code !== 0) {
        bad.push(`copy ${n} fails before anything is broken:\n${whole.out.slice(-2000)}`);
        return;
      }
      while (next < BREAKS.length) {
        const b = BREAKS[next++];
        const path = join(dir, b.file);
        const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
        const what = `${b.file}: ${b.from.trim().split("\n")[0]}`;
        if (text.split(b.from).length !== 2) {
          bad.push(`not found exactly once: ${what}`);
          continue;
        }
        writeFileSync(path, text.replace(b.from, () => b.to));
        const { code, out } = await vitest(dir, b.tests, ["--bail", "1"]);
        writeFileSync(path, text);
        // Only a failed test counts, not Vitest failing to start.
        const noticed = code !== 0 && /Tests\s+\d+ failed/.test(out);
        const verdict = noticed ? "noticed  " : code !== 0 ? "NO RESULT" : b.invisible ? "invisible" : "UNNOTICED";
        console.log(`${verdict}  ${what}`);
        if (verdict === "NO RESULT" || verdict === "UNNOTICED") bad.push(`${verdict}: ${what}`);
      }
    }),
  );
  clean();
  console.log(bad.length ? `\n${bad.join("\n")}` : `\nAll ${BREAKS.length} breaks accounted for.`);
  process.exit(bad.length ? 1 : 0);
}
void main();
