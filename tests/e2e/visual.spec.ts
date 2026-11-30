import { expect, test } from "@playwright/test";

test("Core page matches baseline", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "phone-webkit", "baselines on Chromium projects only");
  await page.goto("/");
  // The starter character loads from storage after hydration; shoot the loaded sheet.
  await expect(page.getByRole("group", { name: "Strength: 1 of 5" })).toBeVisible();
  await expect(page).toHaveScreenshot("core.png", { fullPage: false });
});
