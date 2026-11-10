import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets } from "./helpers/layout";

test("home has no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await expectNoHorizontalScroll(page);
});

test("lab renders", async ({ page }) => {
  await page.goto("/lab");
  await expect(page.getByRole("heading", { name: "Component lab" })).toBeVisible();
});

test("tap-target helper rejects a selector with no visible matches", async ({ page }) => {
  await page.goto("/");
  await expect(expectTapTargets(page, "#does-not-exist", 44)).rejects.toThrow(
    'no visible elements match "#does-not-exist"',
  );
});

test("lab trait controls have 24px hit areas and no overflow", async ({ page }) => {
  await page.goto("/lab");
  await expect(page.getByRole("group", { name: "Strength 3 of 5" })).toBeVisible();
  await expectTapTargets(page, "main button", 24);
  await expectNoHorizontalScroll(page);
});
