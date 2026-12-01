import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SIDE_COLUMN_PX, SIDE_COLUMN_QUERY } from "@/components/neon/use-receipts-open";

describe("the side-column breakpoint has one source", () => {
  const css = readFileSync(join(process.cwd(), "src/app/neon.css"), "utf8");
  const widths = (kind: "min" | "max") =>
    [...css.matchAll(new RegExp(`\\(${kind}-width:\\s*(\\d+)px\\)`, "g"))].map((m) => Number(m[1])).filter((n) => n >= 700 && n <= 800);

  it("the query is built from the number", () => {
    expect(SIDE_COLUMN_PX).toBe(760);
    expect(SIDE_COLUMN_QUERY).toBe("(min-width: 760px)");
  });

  it("every phone/tablet boundary in neon.css uses it", () => {
    expect(widths("min").length).toBeGreaterThan(0);
    expect(widths("max").length).toBeGreaterThan(0);
    for (const n of widths("min")) expect(n).toBe(SIDE_COLUMN_PX);
    for (const n of widths("max")) expect(n).toBe(SIDE_COLUMN_PX - 1);
  });
});
