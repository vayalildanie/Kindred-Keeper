import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { isPhone } from "./helpers/layout";

async function press(locator: Locator, testInfo: TestInfo) {
  if (isPhone(testInfo)) await locator.tap();
  else await locator.click();
}

/** Resolves true once a service worker is active and controlling this page, false after 8 s. */
async function workerReady(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const ready = navigator.serviceWorker.ready.then(() => true);
    const timeout = new Promise<boolean>((r) => setTimeout(() => r(false), 8000));
    return Promise.race([ready, timeout]);
  });
}

test("after one visit the app reloads offline with the last saved character (Review Focus 1)", async ({ page, context }, testInfo) => {
  await page.goto("/");
  // 1.05 opens locked; these tests tap dots, so they start unlocked.
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("kk.locked", "0");
  });
  await page.reload();
  expect(await workerReady(page), "service worker never became ready").toBe(true);

  await press(page.getByRole("button", { name: "Set Strength to 4" }), testInfo);
  await expect(page.getByRole("group", { name: "Strength: 4 of 5" })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("group", { name: "Strength: 4 of 5" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "KindredKeeper" })).toBeVisible();
});

test("the offline shell makes no requests to other origins", async ({ page, context }) => {
  await page.goto("/");
  expect(await workerReady(page)).toBe(true);
  const foreign: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== new URL(page.url()).origin) foreign.push(r.url());
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("group", { name: /^Strength: \d of 5$/ })).toBeVisible();
  expect(foreign).toEqual([]);
});

test("the precache covers the shell, icons and built assets", async ({ request }) => {
  const sw = await (await request.get("/sw.js")).text();
  const list = /const PRECACHE = (\[[^;]*\]);/.exec(sw);
  expect(list, "no PRECACHE array in sw.js").not.toBeNull();
  const urls = JSON.parse(list![1]) as string[];
  expect(urls).toEqual(expect.arrayContaining(["/", "/manifest.webmanifest", "/icons/icon-192.png", "/clan-art/toreador-icon.svg", "/dice-art/success.svg", "/discipline-art/presence.svg"]));
  expect(urls.filter((u) => u.startsWith("/clan-art/") && !u.endsWith("-icon.svg"))).toEqual([]);
  expect(urls.some((u) => u.startsWith("/_next/static/chunks/") && u.endsWith(".js"))).toBe(true);
  for (const url of urls) expect((await request.get(url)).status(), url).toBe(200);
});

declare global {
  interface Window {
    __kkTestUpdate?: () => void;
  }
}

/** Waits for hydration to install the test hook (it appears after registration runs), then fires it. */
async function triggerUpdate(page: Page) {
  await page.waitForFunction(() => typeof window.__kkTestUpdate === "function");
  await page.evaluate(() => window.__kkTestUpdate?.());
}

test("an update prompt appears, Reload keeps the character, and the toast clears (Review Focus 2)", async ({ page }, testInfo) => {
  await page.goto("/");
  // 1.05 opens locked; these tests tap dots, so they start unlocked.
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("kk.locked", "0");
  });
  await page.reload();
  await press(page.getByRole("button", { name: "Set Strength to 4" }), testInfo);
  await expect(page.getByRole("group", { name: "Strength: 4 of 5" })).toBeVisible();

  await triggerUpdate(page);
  const toast = page.getByRole("status").filter({ hasText: "Update available" });
  await expect(toast).toBeVisible();

  // A marker on window disappears only if the page really reloads.
  await page.evaluate(() => Object.assign(window, { __beforeReload: true }));
  await press(toast.getByRole("button", { name: "Reload" }), testInfo);
  await page.waitForFunction(() => !("__beforeReload" in window));
  await expect(page.getByRole("group", { name: "Strength: 4 of 5" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Update available" })).toHaveCount(0);
});

test("the update toast stays inside the viewport with a 44px Reload button on phones", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "phone layout rule");
  await page.goto("/");
  await triggerUpdate(page);
  const button = page.getByRole("button", { name: "Reload" });
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
});

test("1.09 offline predator and journal", async ({ page, context }, testInfo) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
  });
  const nav = page.getByRole("navigation", { name: "Pages" });
  await press(nav.getByRole("button", { name: "More" }), testInfo);
  await page.getByLabel("Import .yaml").setInputFiles("tests/e2e/fixtures/marguerite.yaml");
  await expect(page.getByRole("banner").getByText("Marguerite Vale").first()).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.reload();
  await press(nav.getByRole("button", { name: "Story" }), testInfo);
  const predator = page.getByRole("main").getByRole("region", { name: "Predator Type" });
  await expect(predator).toContainText("Siren");
  await expect(predator).toContainText("Charisma + Subterfuge");

  const notes = page.getByRole("main").getByRole("textbox", { name: "Notes" });
  await notes.fill("Offline journal entry");
  await page.reload();
  await press(nav.getByRole("button", { name: "Story" }), testInfo);
  await expect(page.getByRole("main").getByRole("textbox", { name: "Notes" })).toHaveValue("Offline journal entry");
});
