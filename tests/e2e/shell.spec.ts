import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./helpers/layout";

test("home has no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await expectNoHorizontalScroll(page);
});

test("lab renders", async ({ page }) => {
  await page.goto("/lab");
  await expect(page.getByRole("heading", { name: "Component lab" })).toBeVisible();
});
