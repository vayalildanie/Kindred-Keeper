import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { isPhone } from "./helpers/layout";

async function ready(page: Page, testInfo: TestInfo) {
  test.skip(testInfo.project.name === "phone-webkit", "baselines on Chromium projects only");
  await page.goto("/");
  // The character loads from storage after hydration; shoot the loaded sheet.
  await expect(page.getByRole("group", { name: "Strength 1 of 5" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test("Core screen matches baseline", async ({ page }, testInfo) => {
  await ready(page, testInfo);
  await expect(page).toHaveScreenshot("core.png");
});

test("Roll screen (before rolling) matches baseline", async ({ page }, testInfo) => {
  await ready(page, testInfo);
  if (isPhone(testInfo)) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Roll" }).tap();
  } else {
    await page.getByRole("banner").getByRole("button", { name: "Roll", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  }
  await expect(page.getByRole("button", { name: /^Roll \d+ dice$/ })).toBeVisible();
  await expect(page).toHaveScreenshot("roll.png");
});
