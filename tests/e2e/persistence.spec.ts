import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { expectNoHorizontalScroll, isPhone } from "./helpers/layout";

async function press(locator: Locator, testInfo: TestInfo) {
  if (isPhone(testInfo)) await locator.tap();
  else await locator.click();
}

/** Starts from empty storage once; later reloads keep whatever the app saved. */
async function freshStart(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("group", { name: "Strength 1 of 5" })).toBeVisible();
}

async function modeButton(page: Page, testInfo: TestInfo, mode: "Edit" | "Play"): Promise<Locator> {
  if (isPhone(testInfo)) {
    await press(page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "More" }), testInfo);
    return page.getByRole("dialog").getByRole("button", { name: mode, exact: true });
  }
  return page.getByRole("banner").getByRole("button", { name: mode, exact: true });
}

async function closeMore(page: Page, testInfo: TestInfo) {
  if (!isPhone(testInfo)) return;
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("Strength survives a reload", async ({ page }, testInfo) => {
  // A hydration mismatch is reported as a console error (React #418 in production).
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await freshStart(page);
  await press(page.getByRole("button", { name: "Set Strength to 4" }), testInfo);
  await expect(page.getByRole("group", { name: "Strength 4 of 5" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("group", { name: "Strength 4 of 5" })).toBeVisible();
  // The save-status live region stays mounted but empty while saves succeed.
  const saveStatus = page.getByRole("status");
  await expect(saveStatus).toHaveCount(1);
  await expect(saveStatus).toBeEmpty();
  expect((await saveStatus.boundingBox())?.height ?? 0).toBe(0);
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test("Play mode survives a reload", async ({ page }, testInfo) => {
  await freshStart(page);
  await press(await modeButton(page, testInfo, "Play"), testInfo);
  await closeMore(page, testInfo);
  await expect(page.getByRole("button", { name: "Set Strength to 4" })).toBeDisabled();

  await page.reload();
  await expect(page.getByRole("group", { name: "Strength 1 of 5" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set Strength to 4" })).toBeDisabled();
  await expect(await modeButton(page, testInfo, "Play")).toHaveAttribute("aria-pressed", "true");
  await closeMore(page, testInfo);
});
