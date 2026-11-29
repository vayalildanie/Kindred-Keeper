import { readSheet } from "@/lib/sheet/read";

/** Opens "name: Ana / clan: Brujah" plus `body`; throws if it cannot open. */
export function open(body: string, clan = "Brujah") {
  const r = readSheet(`name: Ana\nclan: ${clan}\n${body}`);
  if (!r.ok) throw new Error(r.error.message);
  return r;
}
