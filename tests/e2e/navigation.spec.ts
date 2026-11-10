import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets, isPhone } from "./helpers/layout";

test("desktop shows section tabs and hides bottom nav", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await page.goto("/");
  await expect(page.getByRole("tablist", { name: "Sheet sections" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeHidden();
});

test("phones show bottom nav and hide section tabs", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "phone only");
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Sheet sections" })).toBeHidden();
});

test("shell has no horizontal scroll and adequate tap targets", async ({ page }, testInfo) => {
  await page.goto("/");
  await expectNoHorizontalScroll(page);
  await expectTapTargets(page, "nav a, nav button, header button", isPhone(testInfo) ? 44 : 32);
});

test("not-yet-built screens say coming in week 2", async ({ page }, testInfo) => {
  await page.goto("/");
  if (isPhone(testInfo)) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Powers" }).tap();
  } else {
    await page.getByRole("tab", { name: "Powers" }).click();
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
