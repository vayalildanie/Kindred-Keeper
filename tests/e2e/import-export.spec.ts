import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets, isPhone } from "./helpers/layout";

const FIXTURES = path.resolve(__dirname, "../../schema/fixtures");
const fixturePath = (name: string, file: string) => path.join(FIXTURES, name, file);

async function press(locator: Locator, testInfo: TestInfo) {
  if (isPhone(testInfo)) await locator.tap();
  else await locator.click();
}

/** Waits for open/close animations so measured boxes are final (zoom-in scales the dialog). */
async function settled(locator: Locator) {
  await locator.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
}

async function freshStart(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("group", { name: "Strength 1 of 5" })).toBeVisible();
}

/** Desktop: the header button; phones: More → Characters. */
async function openCharacters(page: Page, testInfo: TestInfo): Promise<Locator> {
  if (isPhone(testInfo)) {
    await press(page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "More" }), testInfo);
    await press(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Characters" }), testInfo);
  } else {
    await press(page.getByRole("banner").getByRole("button", { name: /^Characters/ }), testInfo);
  }
  const sheet = page.getByRole("dialog", { name: "Characters" });
  await expect(sheet).toBeVisible();
  // The More sheet must be gone from the DOM, not just closing.
  await expect(page.locator("[role=dialog]")).toHaveCount(1);
  await settled(sheet);
  return sheet;
}

async function closeSheet(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

const storedIndex = (page: Page) =>
  page.evaluate(() => ({ index: localStorage.getItem("kk.characters"), active: localStorage.getItem("kk.active") }));

test("imports a Progeny file, keeps it across a reload and downloads it byte for byte (R-D2)", async ({ page }, testInfo) => {
  await freshStart(page);
  let sheet = await openCharacters(page, testInfo);
  await sheet.getByLabel("Import file").setInputFiles(fixturePath("complete-example", "input.json"));
  const list = sheet.getByRole("list", { name: "Characters" });
  await expect(list.getByRole("button", { name: "Morgan Vale", exact: true })).toHaveAttribute("aria-current", "true");
  await expect(sheet.getByRole("status")).toContainText("Imported Morgan Vale");
  await expect(list.getByRole("listitem")).toHaveCount(2);

  await closeSheet(page);
  await expect(page.getByRole("banner")).toContainText("Morgan Vale");
  await page.reload();
  await expect(page.getByRole("banner")).toContainText("Morgan Vale");

  sheet = await openCharacters(page, testInfo);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(sheet.getByRole("button", { name: "Download" }), testInfo),
  ]);
  expect(download.suggestedFilename()).toBe("morgan-vale.progeny.json");
  const bytes = readFileSync(await download.path());
  expect(bytes.equals(readFileSync(fixturePath("complete-example", "expected.json")))).toBe(true);
});

test("an invalid file shows the field path and leaves the active character untouched (Review Focus 1)", async ({ page }, testInfo) => {
  await freshStart(page);
  const sheet = await openCharacters(page, testInfo);
  const before = await storedIndex(page);
  await sheet.getByLabel("Import file").setInputFiles(fixturePath("err-rating-string", "input.json"));
  await expect(sheet.getByRole("alert")).toContainText("skills.occult");
  const list = sheet.getByRole("list", { name: "Characters" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list.getByRole("button", { name: "Unnamed character", exact: true })).toHaveAttribute("aria-current", "true");
  expect(await storedIndex(page)).toEqual(before);
});

test("an empty file says so and changes nothing (Review Focus 3)", async ({ page }, testInfo) => {
  await freshStart(page);
  const sheet = await openCharacters(page, testInfo);
  const before = await storedIndex(page);
  await sheet
    .getByLabel("Import file")
    .setInputFiles({ name: "empty.json", mimeType: "application/json", buffer: Buffer.alloc(0) });
  await expect(sheet.getByRole("alert")).toContainText("File is empty");
  await expect(sheet.getByRole("list", { name: "Characters" }).getByRole("listitem")).toHaveCount(1);
  expect(await storedIndex(page)).toEqual(before);
});

test("backs up all characters and restores them", async ({ page }, testInfo) => {
  await freshStart(page);
  const sheet = await openCharacters(page, testInfo);
  await sheet.getByLabel("Import file").setInputFiles(fixturePath("complete-example", "input.json"));
  await expect(sheet.getByRole("status")).toContainText("Imported Morgan Vale");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(sheet.getByRole("button", { name: "Back up all" }), testInfo),
  ]);
  expect(download.suggestedFilename()).toMatch(/^kindredkeeper-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const text = readFileSync(await download.path(), "utf8");
  expect(JSON.parse(text)).toMatchObject({ app: "kindredkeeper", type: "backup", version: 1 });

  await sheet.getByLabel("Restore backup").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await expect(sheet.getByRole("status")).toContainText("Restored 2 characters");
  await expect(sheet.getByRole("list", { name: "Characters" }).getByRole("listitem")).toHaveCount(4);
});

test("switches and deletes characters with a confirmation", async ({ page }, testInfo) => {
  await freshStart(page);
  let sheet = await openCharacters(page, testInfo);
  await sheet.getByLabel("Import file").setInputFiles(fixturePath("complete-example", "input.json"));
  const list = sheet.getByRole("list", { name: "Characters" });
  await expect(list.getByRole("button", { name: "Morgan Vale", exact: true })).toHaveAttribute("aria-current", "true");

  await press(list.getByRole("button", { name: "Unnamed character", exact: true }), testInfo);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("banner")).not.toContainText("Morgan Vale");

  sheet = await openCharacters(page, testInfo);
  await press(sheet.getByRole("button", { name: "Delete Morgan Vale" }), testInfo);
  const confirm = page.getByRole("alertdialog", { name: "Delete Morgan Vale?" });
  await expect(confirm).toBeVisible();
  await settled(confirm);
  await expectTapTargets(page, "[role=alertdialog] button", isPhone(testInfo) ? 44 : 32);
  await press(confirm.getByRole("button", { name: "Delete", exact: true }), testInfo);
  await expect(confirm).toBeHidden();
  await expect(sheet.getByRole("list", { name: "Characters" }).getByRole("listitem")).toHaveCount(1);
});

test("the Characters sheet fits the screen with adequate tap targets", async ({ page }, testInfo) => {
  await freshStart(page);
  const sheet = await openCharacters(page, testInfo);
  await sheet.getByLabel("Import file").setInputFiles(fixturePath("minimal", "input.json"));
  await expect(sheet.getByRole("list", { name: "Import warnings" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectTapTargets(page, "[role=dialog] button", isPhone(testInfo) ? 44 : 32);
  for (const label of ["Import file", "Restore backup"]) {
    const box = await sheet.locator("label").filter({ hasText: label }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(isPhone(testInfo) ? 44 : 32);
  }
  const sheetBox = (await sheet.boundingBox())!;
  expect(sheetBox.x + sheetBox.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
});
