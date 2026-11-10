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
  const offenders = await page.locator(selector).evaluateAll((els, minSize) => {
    return els
      .map((el) => {
        const r = el.getBoundingClientRect();
        const visible = r.width > 0 && r.height > 0;
        const name =
          el.getAttribute("aria-label") ?? (el.textContent ?? "").trim() ?? el.tagName;
        return { visible, name: name || el.tagName, w: r.width, h: r.height, min: minSize };
      })
      .filter((t) => t.visible && (t.w < t.min || t.h < t.min))
      .map((t) => `${t.name} (${Math.round(t.w)}x${Math.round(t.h)})`);
  }, min);
  expect(offenders, `tap targets below ${min}px: ${offenders.join(", ")}`).toEqual([]);
}

export function isPhone(testInfo: TestInfo): boolean {
  return testInfo.project.name.startsWith("phone");
}
