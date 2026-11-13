import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets, isPhone } from "./helpers/layout";

test("desktop shows section tabs and hides bottom nav", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Sheet sections" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeHidden();
});

test("phones show bottom nav and hide section tabs", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "phone only");
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sheet sections" })).toBeHidden();
});

test("shell has no horizontal scroll and adequate tap targets", async ({ page }, testInfo) => {
  await page.goto("/");
  await expectNoHorizontalScroll(page);
  await expectTapTargets(page, "nav a, nav button, header button", isPhone(testInfo) ? 44 : 32);
});

test("phones: the More sheet's buttons, Close included, are 44px tap targets", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "phone only");
  await page.goto("/");
  await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "More" }).tap();
  const dialog = page.getByRole("dialog", { name: "More" });
  await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
  await expectTapTargets(page, "[role=dialog] button", 44);
});

test("desktop: the Roll sheet's buttons, Close included, are 32px tap targets", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Roll", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Roll" });
  await expect(dialog.getByRole("button", { name: /^Roll \d+ dice$/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
  await expectTapTargets(page, "[role=dialog] button", 32);
});

test("not-yet-built screens say coming in week 2", async ({ page }, testInfo) => {
  await page.goto("/");
  if (isPhone(testInfo)) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Powers" }).tap();
  } else {
    await page.getByRole("navigation", { name: "Sheet sections" }).getByRole("button", { name: "Powers" }).click();
  }
  await expect(page.getByText("Coming in week 2")).toBeVisible();
});

test("bottom nav stays inside the viewport on iOS Safari", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone-webkit", "webkit only");
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height);
});

test("tablet width (768px) has no horizontal scroll and the Roll button is on screen", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop Chromium only");
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Sheet sections" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  const roll = page.getByRole("banner").getByRole("button", { name: "Roll", exact: true });
  await expect(roll).toBeInViewport({ ratio: 1 });
  const box = (await roll.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(768);
});

test("crossing to desktop while on Roll falls back to Core", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "resizes a Chromium desktop page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Roll" }).click();
  await expect(page.getByRole("heading", { name: "Roll", level: 2 })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  const sections = page.getByRole("navigation", { name: "Sheet sections" });
  await expect(sections.getByRole("button", { name: "Core" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Attributes" })).toBeVisible();
});

test("iOS Safari: viewport-fit=cover and safe-area padding on the bottom nav", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone-webkit", "webkit only");
  await page.goto("/");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0b0c10");
  const nav = page.getByRole("navigation", { name: "Primary" });
  // The emulator reports a 0px inset, so check the matching stylesheet rule (Tailwind nests it in @layer).
  const paddingRule = await nav.evaluate((el) => {
    const find = (rules: CSSRuleList): string | null => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSStyleRule && el.matches(rule.selectorText)) {
          if (rule.style.paddingBottom.includes("safe-area-inset-bottom")) return rule.style.paddingBottom;
        }
        if ("cssRules" in rule) {
          const nested = find((rule as CSSGroupingRule).cssRules);
          if (nested) return nested;
        }
      }
      return null;
    };
    for (const sheet of Array.from(document.styleSheets)) {
      const hit = find(sheet.cssRules);
      if (hit) return hit;
    }
    return null;
  });
  expect(paddingRule).toContain("env(safe-area-inset-bottom)");
});
