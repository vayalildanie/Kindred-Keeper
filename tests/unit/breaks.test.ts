// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { BREAKS } from "../breaks/breaks";

it.each(BREAKS)("$file: $from", ({ file, from, to, tests }) => {
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  expect(text.split(from)).toHaveLength(2);
  expect(to).not.toBe(from);
  expect(tests.length).toBeGreaterThan(0);
  for (const t of tests) expect(existsSync(t), t).toBe(true);
});
