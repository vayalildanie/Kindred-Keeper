import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { expectNoHorizontalScroll, isPhone } from "./helpers/layout";

async function press(locator: ReturnType<Page["locator"]>, testInfo: TestInfo) {
  if (isPhone(testInfo)) await locator.tap();
  else await locator.click();
}

async function setMode(page: Page, testInfo: TestInfo, mode: "Edit" | "Play") {
  if (isPhone(testInfo)) {
    await press(page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "More" }), testInfo);
    await press(page.getByRole("dialog").getByRole("button", { name: mode, exact: true }), testInfo);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  } else {
    await press(page.getByRole("banner").getByRole("button", { name: mode, exact: true }), testInfo);
  }
}

test("setting Strength to 4 updates the pips", async ({ page }, testInfo) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: "Set Strength to 4" }), testInfo);
  await expect(page.getByRole("group", { name: "Strength 4 of 5" })).toBeVisible();
});

test("Play mode locks Core ratings but Roll still rolls", async ({ page }, testInfo) => {
  await page.goto("/");
  await setMode(page, testInfo, "Play");
  await expect(page.getByRole("button", { name: "Set Strength to 4" })).toBeDisabled();

  if (isPhone(testInfo)) {
    await press(page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Roll" }), testInfo);
    await press(page.getByRole("button", { name: /^Roll \d+ dice$/ }), testInfo);
    await expect(page.getByRole("main").getByRole("status")).toContainText(/\d/);
  } else {
    await press(page.getByRole("banner").getByRole("button", { name: "Roll", exact: true }), testInfo);
    const dialog = page.getByRole("dialog");
    await press(dialog.getByRole("button", { name: /^Roll \d+ dice$/ }), testInfo);
    await expect(dialog.getByRole("status")).toContainText(/\d/);
  }
});

test("long skill labels do not scroll horizontally at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lab");
  await expect(page.getByRole("group", { name: /^Persuasion \(Seduction, Fast Talk\)/ })).toBeVisible();
  await expectNoHorizontalScroll(page);
});
