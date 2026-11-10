import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets, isPhone } from "./helpers/layout";

test("dice tray rolls the stepped pool", async ({ page }, testInfo) => {
  await page.goto("/lab#dice");
  await page.getByRole("button", { name: "More dice" }).click();
  await page.getByRole("button", { name: /^Roll 9 dice$/ }).click();
  await expect(page.locator("#dice [data-die]")).toHaveCount(9);
  await expectTapTargets(page, "#dice button", isPhone(testInfo) ? 44 : 32);
  await expectNoHorizontalScroll(page);
});
