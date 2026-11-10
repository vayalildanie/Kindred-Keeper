import { expect, type Page, type TestInfo } from "@playwright/test";

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page scrolls horizontally").toBeLessThanOrEqual(0);
}

export async function expectTapTargets(
  page: Page,
  selector: string,
  min: number,
): Promise<void> {
  const visible = page.locator(selector).filter({ visible: true });
  const count = await visible.count();
  expect(count, `no visible elements match "${selector}"`).toBeGreaterThan(0);
  const offenders = await visible.evaluateAll((els, minSize) => {
    return els
      .map((el) => {
        const r = el.getBoundingClientRect();
        const labelledBy = el.getAttribute("aria-labelledby");
        const labelText = labelledBy
          ? labelledBy
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
              .join(" ")
              .trim()
          : "";
        const name =
          el.getAttribute("aria-label") ||
          labelText ||
          (el.textContent ?? "").trim() ||
          el.getAttribute("title") ||
          el.tagName;
        return { name, w: r.width, h: r.height };
      })
      .filter((t) => t.w < minSize || t.h < minSize)
      .map((t) => `${t.name} (${Math.round(t.w)}x${Math.round(t.h)})`);
  }, min);
  expect(offenders, `tap targets below ${min}px: ${offenders.join(", ")}`).toEqual([]);
}

export function isPhone(testInfo: TestInfo): boolean {
  return testInfo.project.name.startsWith("phone");
}
