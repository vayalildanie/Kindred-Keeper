import { expect, test } from "@playwright/test";

type Icon = { src: string; sizes: string; type: string; purpose?: string };

test("the manifest has the exact fields the install flow needs", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("manifest+json");
  const m = await res.json();
  expect(m).toMatchObject({
    name: "KindredKeeper",
    short_name: "KindredKeeper",
    description: "Vampire: The Masquerade 5th Edition character sheet — offline, installable.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#07080a",
    theme_color: "#07080a",
  });
  const icons = m.icons as Icon[];
  expect(icons.map((i) => `${i.sizes}:${i.purpose ?? "any"}`).sort()).toEqual(["192x192:any", "512x512:any", "512x512:maskable"]);
});

test("every manifest icon is a PNG of the size it claims", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  for (const icon of m.icons as Icon[]) {
    const res = await request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    expect(res.headers()["content-type"], icon.src).toBe("image/png");
    const png = await res.body();
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    expect(`${w}x${h}`, icon.src).toBe(icon.sizes);
  }
});

test("the page links a 180px apple-touch-icon that exists", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect(href).toBeTruthy();
  const res = await request.get(href!);
  expect(res.status()).toBe(200);
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
});

test("the page links the manifest and sets the theme colour", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", "#07080a");
});

test("the page links a tab icon that exists", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(href).toContain("/favicon.ico");
  expect((await request.get(href!)).status()).toBe(200);
});
