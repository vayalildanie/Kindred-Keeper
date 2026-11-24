import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLAN_CSS_BEGIN, CLAN_CSS_END, clanCss } from "../src/lib/clan-css";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "src/app/globals.css");
const css = readFileSync(file, "utf8");

const begin = css.indexOf(CLAN_CSS_BEGIN);
const end = css.indexOf(CLAN_CSS_END);
let next: string;
if (begin !== -1 && end !== -1) {
  next = css.slice(0, begin) + clanCss() + css.slice(end + CLAN_CSS_END.length);
} else {
  // First run: replace the old hand-written block (comment + one rule per clan).
  const legacy = /\/\* Per-clan tokens[\s\S]*?\[data-clan="thin-blood"\][^\n]*/;
  if (!legacy.test(css)) throw new Error("globals.css has neither generated markers nor the legacy clan block");
  next = css.replace(legacy, () => clanCss());
}
writeFileSync(file, next);
console.log("globals.css clan tokens regenerated");
