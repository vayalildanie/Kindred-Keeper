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

test("home has exactly one h1", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("a portalled sheet inherits the clan colour", async ({ page }) => {
  await page.goto("/lab");
  await page.getByRole("combobox", { name: "Clan" }).selectOption("ventrue");
  await expect(page.locator("html")).toHaveAttribute("data-clan", "ventrue");
  await page.getByRole("button", { name: "Open sheet" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const clanOf = (sel: string) =>
    page.locator(sel).first().evaluate((el) => getComputedStyle(el).getPropertyValue("--clan").trim());
  const shell = await clanOf("main [data-clan]");
  expect(shell).toBe("#3b74d6");
  expect(await dialog.evaluate((el) => getComputedStyle(el).getPropertyValue("--clan").trim())).toBe(shell);
});
