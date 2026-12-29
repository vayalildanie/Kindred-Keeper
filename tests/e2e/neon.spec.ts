import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, expectTapTargets, isPhone } from "./helpers/layout";

const FILE = join(__dirname, "fixtures/marguerite.yaml");
const TEXT = readFileSync(FILE, "utf8");

const nav = (page: Page) => page.getByRole("navigation", { name: "Pages" });
const input = (page: Page) => page.getByRole("textbox", { name: "Command line for rolls and commands" });

async function go(page: Page, name: string) {
  await nav(page).getByRole("button", { name }).click();
  await expect(nav(page).getByRole("button", { name })).toHaveAttribute("aria-current", "page");
}

async function importFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer } | string) {
  await go(page, "More");
  await page.getByLabel("Import .yaml").setInputFiles(file);
}

async function withMarguerite(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("banner")).toContainText("New character");
  await importFile(page, FILE);
  await expect(page.getByRole("status").filter({ hasText: "Imported Marguerite Vale" })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
}

/** Flips More → Lock editing (1.05: the app opens locked; commands run only while locked). */
async function toggleLock(page: Page) {
  await go(page, "More");
  await page.getByRole("main").getByRole("button", { name: "Lock editing" }).click();
}

test("an imported character shows with its clan glow and Hunger", async ({ page }) => {
  await withMarguerite(page);
  await expect(page.locator("html")).toHaveAttribute("data-clan", "toreador");
  await expect(page.getByLabel("Hunger 2 of 5")).toBeVisible();
});

test("the dice preview shows the pool, Enter prints receipt No.0001", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).fill("(dex, stealth) diff 3");
  const preview = page.getByTestId("dice-preview");
  await expect(preview).toHaveClass(/\bon\b/);
  await expect(preview.getByTestId("die-normal")).toHaveCount(3);
  await expect(preview.getByTestId("die-hunger")).toHaveCount(2);
  if (isPhone(testInfo)) {
    // The toast must never cover the command line on a phone.
    const p = await preview.boundingBox();
    const i = await input(page).boundingBox();
    expect(p!.y + p!.height).toBeLessThanOrEqual(i!.y);
  }
  await input(page).press("Enter");
  await expect(preview).not.toHaveClass(/\bon\b/);
  // Desktop shows receipts in the side column, phones on the Core page.
  await expect(page.locator("article.rc").filter({ visible: true }).first()).toContainText("No.0001");
});

test("a tapped Health box survives a reload", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await page.getByRole("button", { name: /^Health box 2: empty/ }).click();
  await expect(page.getByRole("button", { name: /^Health box 2: superficial/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Health box 2: superficial/ })).toBeVisible();
});

test("export is byte-identical, and re-importing it replaces the character", async ({ page }) => {
  await withMarguerite(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export .yaml" }).click()]);
  expect(download.suggestedFilename()).toBe("marguerite-vale.yaml");
  const exported = readFileSync(await download.path(), "utf8");
  expect(exported).toBe(TEXT);
  const count = await page.locator(".chars > li").count();
  await importFile(page, { name: "marguerite-vale.yaml", mimeType: "text/yaml", buffer: Buffer.from(exported) });
  await expect(page.getByRole("status").filter({ hasText: "Replaced Marguerite Vale" })).toBeVisible();
  await expect(page.locator(".chars > li")).toHaveCount(count);
});

test("a renamed file asks whether it is the same character", async ({ page }) => {
  await withMarguerite(page);
  const renamed = TEXT.replace("name: Marguerite Vale", "name: Margot");
  await importFile(page, { name: "margot.yaml", mimeType: "text/yaml", buffer: Buffer.from(renamed) });
  const ask = page.getByRole("alertdialog", { name: "Same character renamed, or a new one?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Renamed" }).click();
  await expect(page.getByRole("banner")).toContainText("Margot");
});

test("a file with a mistake shows the line and changes nothing", async ({ page }) => {
  await withMarguerite(page);
  await importFile(page, { name: "bad.yaml", mimeType: "text/yaml", buffer: Buffer.from("name: A\nclan: B\nskills:\n\tbrawl: 2\n") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("line 4");
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
});

test("importing an old file shows the older-version message and changes nothing (1.04)", async ({ page }) => {
  await withMarguerite(page);
  const old = TEXT.replace("sheet: 1.05", "sheet: kindredkeeper/1");
  await importFile(page, { name: "old.yaml", mimeType: "text/yaml", buffer: Buffer.from(old) });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("This file is from an older KindredKeeper");
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
});

test.describe("phone at 360px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("no page scrolls sideways and touch targets are at least 40px", async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), "phone projects only");
    await withMarguerite(page);
    for (const name of ["Core", "Powers", "Story", "Advance", "More"]) {
      await go(page, name);
      await expectNoHorizontalScroll(page);
      await expectTapTargets(page, "main button, nav button, .dock button, .dock input", 40);
    }
  });
});

test("desktop shows the rail, the top command bar and the receipts column", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Roll results" })).toBeVisible();
  const bar = await input(page).boundingBox();
  expect(bar!.y).toBeLessThan(80);
});

test("deleting a character that is not active removes it from the list (compiled build)", async ({ page }) => {
  // The first visit made the starter "New character"; Marguerite is now the active one.
  await withMarguerite(page);
  const before = await page.locator(".chars > li").count();
  expect(before).toBe(2);
  await page.getByRole("button", { name: "Delete New character" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".chars > li")).toHaveCount(before - 1);
});

test("a value in an unexpected shape explains itself instead of failing silently", async ({ page }) => {
  await page.goto("/");
  // Marguerite's 1.04 text with a new name and a tracking block (no id) holding Hunger in a shape the editor can't change.
  const odd = TEXT.replace("name: Marguerite Vale", "name: Odd").replace(/^tracking:[\s\S]*$/m, "tracking:\n  hunger: { now: 2 }\n");
  await importFile(page, { name: "odd.yaml", mimeType: "text/yaml", buffer: Buffer.from(odd) });
  await expect(page.getByRole("banner")).toContainText("Odd");
  await go(page, "Core");
  await page.getByRole("button", { name: "Set Hunger to 3" }).click();
  await expect(page.getByRole("main").getByRole("status").filter({ hasText: "Can't change tracking.hunger" })).toBeVisible();
});

test("Settings: dice symbols show the Dark Pack art on rolled dice", async ({ page }) => {
  await withMarguerite(page);
  const sw = page.getByRole("switch", { name: "Toggle Dice Symbols" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await go(page, "Core");
  // 15 dice: the chance that every one comes up blank is far below one in a billion.
  await input(page).fill("(15)");
  await input(page).press("Enter");
  const symbol = page.locator(".dsym article.rc .t[data-face]:not([data-face=blank]):visible").first();
  await expect(symbol).toBeVisible();
  const mask = await symbol.evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    return s.maskImage || s.getPropertyValue("-webkit-mask-image");
  });
  expect(mask).toContain("dice-art/");
  await expect(page.locator(".dsym article.rc .t[data-face] .tv").first()).toBeHidden();
});

test("tapping an earlier receipt opens it in full; only one is open", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  for (const n of ["(3)", "(4)"]) {
    await input(page).fill(n);
    await input(page).press("Enter");
  }
  const lists = page.locator(".rlist:visible");
  await expect(lists.first().locator("article.rc")).toHaveCount(1);
  await lists.first().locator("button.mini-b").first().click();
  await expect(lists.first().locator("article.rc")).toHaveCount(1);
  await expect(lists.first().locator("article.rc")).toContainText("No.0001");
});

test("commands chained with ; each print a receipt; the last one is open", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).fill("(3); dmg 1; rest agg");
  await input(page).press("Enter");
  const list = page.locator(".rlist:visible").first();
  await expect(list.locator("article.rc")).toHaveCount(1);
  await expect(list.locator("article.rc")).toContainText("No aggravated Willpower damage to recover");
  await expect(list.locator("button.mini-b")).toHaveCount(2);
  await expect(input(page)).toHaveValue("");
});

test("1.03: a tap after a roll is undone first, then the roll; Remorse changes Humanity", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).fill("(3)");
  await input(page).press("Enter");
  // The command line keeps focus after Enter, so on desktop its palette stays open over the top of
  // the sheet; since 1.08 it is tall enough (with Linux fonts) to cover the Health track. Close it
  // the way a player would before tapping the sheet.
  await input(page).press("Escape");
  await page.getByRole("button", { name: /^Health box 2: empty/ }).click();
  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(page.getByRole("button", { name: /^Health box 2: empty/ })).toBeVisible();
  await expect(page.locator(".rlist:visible").first().getByRole("status")).toContainText("Undid tap: Health");
  await input(page).fill("remorse");
  await input(page).press("Enter");
  await expect(page.locator(".rlist:visible").first().locator("article.rc")).toContainText(/Remorse: (success|failed)/);
});

test("Powers: the clan card, and a dots tap that undo takes back", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Powers");
  const main = page.getByRole("main");
  await expect(main.getByRole("region", { name: "Common Disciplines" })).toContainText("In clan: Auspex · Celerity · Presence");
  await main.getByRole("button", { name: "Set Presence to 3" }).click();
  // 1.05 part B: a new dot asks for its power; closing leaves it to choose later.
  await page.getByRole("dialog", { name: /Choose a Presence power/ }).getByRole("button", { name: "Close" }).click();
  await expect(main.getByRole("group", { name: "Presence: 3 of 5" })).toBeVisible();
  await toggleLock(page);
  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Powers");
  // Locked, the card shows its dots as a picture, not as buttons.
  await expect(main.getByRole("region", { name: "Presence" }).getByRole("img", { name: "2 of 5" })).toBeVisible();
});

test("Powers locked view: dimmed rows unfold, and the Locked chip shows once editing is locked", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Powers");
  const main = page.getByRole("main");
  await expect(main).toContainText("Not learned yet · 8");
  const row = main.getByRole("button", { name: /^Animalism/ });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(main.getByText("0 dots, not learned yet.")).toBeVisible();
  await expect(main.getByRole("button", { name: "Set Animalism to 1" })).toBeVisible();
  await go(page, "More");
  await main.getByRole("button", { name: "Lock editing" }).click();
  await go(page, "Powers");
  await expect(main.locator(".rob.lock")).toHaveText("Locked");
});

test("Spend experience: a raise on Core is charged and listed on Advance", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Advance");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Spend experience" }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Spending XP · 0 left" })).toBeVisible();
  await go(page, "Core");
  const set2 = main.getByRole("button", { name: "Set Strength to 2" });
  await set2.scrollIntoViewIfNeeded();
  await set2.click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Spending XP · 10 over" })).toBeVisible();
  await go(page, "Advance");
  await expect(main.getByRole("region", { name: "This session" })).toContainText("Strength 1 → 2 · 10 XP");
  await expect(main.getByRole("region", { name: "Spent" })).toContainText("25");
});

// 1.05 part A: receipts live in the character file; commands run only while locked.
const receiptList = (page: Page) => page.locator(".rlist:visible").first();

test("1.05: a roll survives a reload and undo still works", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).fill("(3)");
  await input(page).press("Enter");
  await expect(receiptList(page).locator("article.rc")).toContainText("No.0001");
  await page.reload();
  await expect(receiptList(page).locator("article.rc")).toContainText("No.0001");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Undid (3)" }).first()).toBeVisible();
});

test("1.05: spend experience, lock, see the session receipt, undo it", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Advance");
  await page.getByRole("main").getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Core");
  const set2 = page.getByRole("main").getByRole("button", { name: "Set Strength to 2" });
  await set2.scrollIntoViewIfNeeded();
  await set2.click();
  await toggleLock(page);
  await go(page, "Core");
  await expect(receiptList(page).locator("article.rc")).toContainText("Strength 1 → 2");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(page.getByRole("main").getByRole("group", { name: "Strength: 1 of 5" })).toBeVisible();
});

test("1.05: export with receipts and re-import keeps them, and undo works after", async ({ page }) => {
  await withMarguerite(page);
  await input(page).fill("(3)");
  await input(page).press("Enter");
  await go(page, "More");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export .yaml" }).click()]);
  const exported = readFileSync(await download.path(), "utf8");
  expect(exported).toMatch(/^receipts:/m);
  await input(page).fill("undo");
  await input(page).press("Enter");
  await page.getByLabel("Import .yaml").setInputFiles({ name: "m.yaml", mimeType: "text/yaml", buffer: Buffer.from(exported) });
  await expect(page.getByRole("status").filter({ hasText: "Replaced Marguerite Vale" })).toBeVisible();
  await go(page, "Core");
  await expect(receiptList(page).locator("article.rc")).toContainText("No.0001");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Undid (3)" }).first()).toBeVisible();
});

test("1.05: no receipts on any page while spending; back after", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).fill("(3)");
  await input(page).press("Enter");
  await expect(receiptList(page).locator("article.rc")).toBeVisible();
  await toggleLock(page);
  await go(page, "Advance");
  const spend = page.getByRole("main").getByRole("button", { name: "Spend experience" });
  await spend.click();
  await go(page, "Core");
  await expect(page.locator(".rc:visible, .mini-b:visible")).toHaveCount(0);
  await go(page, "Advance");
  await spend.click();
  await go(page, "Core");
  await expect(receiptList(page).locator("article.rc")).toBeVisible();
});

test("1.05: unlocked shows the Lock line; Lock brings the command line back", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  const banner = page.getByRole("banner");
  await expect(banner).toContainText("Unlocked for editing. Lock to roll.");
  await expect(input(page)).toHaveCount(0);
  // By keyboard: on phones the "Update available" toast can sit over the dock and take a tap.
  await banner.getByRole("button", { name: "Lock", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(input(page)).toBeVisible();
});

// 1.05 part B: a new Discipline dot asks for its power; the session's receipt holds both.
const main = (page: Page) => page.getByRole("main");
const dominate = (page: Page) => main(page).getByRole("region", { name: "Dominate" });

/** Opens Powers, unfolds Dominate (Marguerite has none), takes the first dot and picks Cloud Memory. */
async function firstDominateDot(page: Page) {
  await go(page, "Powers");
  await main(page).getByRole("button", { name: /^Dominate/ }).first().click();
  await main(page).getByRole("button", { name: "Set Dominate to 1" }).click();
  const pick = page.getByRole("dialog", { name: /Choose a Dominate power/ });
  await pick.getByRole("button", { name: /^Cloud Memory/ }).click();
  await expect(pick).toHaveCount(0);
  await expect(dominate(page)).toContainText("Cloud Memory");
}

async function startSpending(page: Page) {
  await toggleLock(page);
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
}

async function endSpending(page: Page) {
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await toggleLock(page);
}

test("1.05 part B: spending, a Dominate dot and Cloud Memory, Lock, undo takes both and the experience back", async ({ page }) => {
  await withMarguerite(page);
  await startSpending(page);
  await firstDominateDot(page);
  await endSpending(page);
  await go(page, "Core");
  await expect(receiptList(page).locator("article.rc")).toContainText("Cloud Memory");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Powers");
  await expect(dominate(page)).toHaveCount(0);
  await go(page, "Advance");
  await expect(main(page)).toContainText("15");
});

test("1.05 part B: a reload mid-session keeps the pick", async ({ page }) => {
  await withMarguerite(page);
  await startSpending(page);
  await firstDominateDot(page);
  await page.reload();
  await expect(page.getByRole("banner")).toContainText("Spending XP");
  await go(page, "Powers");
  await expect(dominate(page)).toContainText("Cloud Memory");
});

test("1.05 part B: export with receipts, import, undo the session", async ({ page }) => {
  await withMarguerite(page);
  await startSpending(page);
  await firstDominateDot(page);
  await endSpending(page);
  await go(page, "More");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export .yaml" }).click()]);
  const exported = readFileSync(await download.path(), "utf8");
  expect(exported).toMatch(/Cloud Memory/);
  await page.getByLabel("Import .yaml").setInputFiles({ name: "m.yaml", mimeType: "text/yaml", buffer: Buffer.from(exported) });
  await expect(page.getByRole("status").filter({ hasText: "Replaced Marguerite Vale" })).toBeVisible();
  await go(page, "Core");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Powers");
  await expect(dominate(page)).toHaveCount(0);
});

test("1.05 part B: Lock reminder for an unmet amalgam", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await firstDominateDot(page);
  await dominate(page).getByRole("button", { name: "Set Dominate to 2" }).click();
  // Unlocked, Dementation (needs Obfuscate 2; Marguerite has 1) is marked but allowed.
  await page.getByRole("dialog", { name: /Choose a Dominate power/ }).getByRole("button", { name: /^Dementation/ }).click();
  await toggleLock(page);
  const reminder = page.getByRole("dialog", { name: "Some powers are missing what they need" });
  await expect(reminder).toContainText("Dementation (Dominate 2) needs Obfuscate 2");
  await reminder.getByRole("button", { name: "Lock anyway" }).click();
  await expect(reminder).toHaveCount(0);
  await expect(input(page)).toBeVisible();
});

test("1.06: Powers details float on desktop hover without resizing the card, and stay inline on phone tap", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Powers");
  const presence = page.getByRole("main").getByRole("region", { name: "Presence" });
  const awe = presence.getByRole("button", { name: /^Awe/ });
  const card = presence.getByRole("region", { name: "Awe" });
  const vw = page.viewportSize()!.width;
  if (vw >= 760) {
    const before = (await presence.boundingBox())!.height;
    await awe.hover();
    await expect(card).toBeVisible();
    const after = (await presence.boundingBox())!.height;
    const tip = (await card.boundingBox())!;
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
    expect(tip.x + tip.width).toBeLessThanOrEqual(vw);
  } else {
    await awe.click();
    await expect(card).toBeVisible();
    // Moving away on mobile keeps the inline details open.
    await page.getByRole("main").getByRole("heading", { name: "Powers" }).hover();
    await expect(card).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("1.07: parenthesized rolls, auto-complete, specialty, inline bs, redo, and keys", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");

  const cmd = input(page);
  const preview = page.getByTestId("dice-preview");

  // Focus via .focus() rather than .click() so a transient "Update available" toast on phones can't intercept the tap.
  // Auto-pairing `(` -> `()` and live preview without a difficulty:
  // Marguerite has Charisma 4, Persuasion 3 (specialty: Seduction), Blood Potency 1 (+2 surge), Hunger 2.
  await cmd.focus();
  await cmd.pressSequentially("(cha, pers");
  await expect(cmd).toHaveValue("(cha, pers)");
  await expect(preview).toHaveClass(/\bon\b/);
  await expect(preview.getByTestId("die-normal")).toHaveCount(5);
  await expect(preview.getByTestId("die-hunger")).toHaveCount(2);

  // Typing `)` expands `pers` -> `persuasion` and steps cleanly past the existing `)`.
  await cmd.pressSequentially(")");
  await expect(cmd).toHaveValue("(cha, persuasion)");

  // Appending `+`-separated modifiers previews Specialty (+1) + inline Blood Surge (+2) = 10 dice.
  await cmd.pressSequentially(" specialty + bs + diff 2");
  await expect(cmd).toHaveValue("(cha, persuasion) specialty + bs + diff 2");
  await expect(preview).toHaveClass(/\bon\b/);
  await expect(preview.getByTestId("die-normal")).toHaveCount(8);
  await expect(preview.getByTestId("die-hunger")).toHaveCount(2);
  await expect(preview).toContainText("Specialty (Seduction) +1");
  await expect(preview).toContainText("Blood Surge +2 (rolls 1 Rouse check first — Hunger may rise by 1)");

  // Enter runs the combined Blood Surge Rouse check + surged roll in one receipt.
  await cmd.press("Enter");
  await expect(preview).not.toHaveClass(/\bon\b/);

  const list = receiptList(page);
  const rc = list.locator("article.rc");
  await expect(rc).toContainText("No.0001");
  await expect(rc.locator(".rc-bs")).toContainText("Blood Surge Rouse");
  const rouseLabel = await rc.locator(".rc-bs [role=img]").getAttribute("aria-label");
  const diceLabel = await rc.locator(".tiles[role=img]").getAttribute("aria-label");
  const textBeforeUndo = await rc.locator(".rc-txt").textContent();
  expect(rouseLabel).toMatch(/^Blood Surge Rouse die: \d+$/);
  expect(diceLabel).toContain("(Blood Surge)");

  // `undo` removes the receipt and restores Marguerite's starting Hunger (2 of 5).
  await cmd.fill("undo");
  await cmd.press("Enter");
  await expect(list.locator("article.rc")).toHaveCount(0);
  await expect(page.getByLabel("Hunger 2 of 5")).toBeVisible();

  // `redo` restores the EXACT same Rouse die, pool dice values, and receipt No.0001 without re-rolling.
  await cmd.fill("redo");
  await cmd.press("Enter");
  await expect(rc).toContainText("No.0001");
  expect(await rc.locator(".rc-bs [role=img]").getAttribute("aria-label")).toBe(rouseLabel);
  expect(await rc.locator(".tiles[role=img]").getAttribute("aria-label")).toBe(diceLabel);
  expect(await rc.locator(".rc-txt").textContent()).toBe(textBeforeUndo);

  // Core bottom Command Shortcuts card is visible with zero horizontal overflow.
  const aliases = main(page).getByRole("region", { name: "Command Shortcuts" });
  await aliases.scrollIntoViewIfNeeded();
  await expect(aliases).toBeVisible();
  await expect(aliases).toContainText("pers");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // More bottom Command Key card shows all 8 sections with zero horizontal overflow.
  await go(page, "More");
  const commandKey = main(page).getByRole("region", { name: "Command Key" });
  await commandKey.scrollIntoViewIfNeeded();
  await expect(commandKey).toBeVisible();
  for (const section of ["Dice Rolling", "Rouse Rolls", "Blood Surge Rolls", "Willpower Rolls", "Hunger", "Humanity", "Earning XP", "Healing Damage"]) {
    await expect(commandKey.getByRole("region", { name: section })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("v1.11: chips in order with a spacer, no sideways scroll, and heal refused", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Core");
  await input(page).focus();
  const chips = page.getByRole("group", { name: "Quick rolls" }).locator(".chip");
  await expect(chips).toHaveText([
    "Diff", "Blood Surge", "Willpower", "Rouse", "(dex, stealth)", "(int, investigation)", "(cha, persuasion)",
    "reroll", "undo", "redo", "clear", "help",
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await input(page).fill("heal 1");
  await input(page).press("Enter");
  await expect(page.getByText("Put dice pools in parentheses, e.g. (dex, stealth)").first()).toBeAttached();
});

test("lit chips stay readable when pointed at (v1.11)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "needs a mouse");
  await withMarguerite(page);
  await input(page).focus();
  const chip = page.getByRole("group", { name: "Quick rolls" }).getByRole("button", { name: "Diff" });
  const colour = () => chip.evaluate((e) => getComputedStyle(e).color);
  const before = await colour();
  await chip.hover();
  await page.waitForTimeout(200); // the 0.12s colour fade
  expect(await colour()).toBe(before);
});

async function assertPowersHeaderInteractive(page: import("@playwright/test").Page, mode: "hover" | "focus") {
  // At 1200 the Presence card passes under the command line; from 1280 (v1.10) it just clears it.
  await page.setViewportSize({ width: 1200, height: 800 });
  await withMarguerite(page);
  await go(page, "Powers");
  const presence = main(page).getByRole("region", { name: "Presence" });
  const awe = presence.getByRole("button", { name: /^Awe/ });
  const detail = presence.getByRole("region", { name: "Awe" });

  await awe.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 80));
  if (mode === "hover") {
    await awe.hover();
  } else {
    await page.mouse.move(5, 5);
    await awe.focus();
  }
  await expect(detail).toBeVisible();

  const cardBox = await presence.boundingBox();
  const cmdBox = await input(page).boundingBox();
  expect(cardBox).not.toBeNull();
  expect(cmdBox).not.toBeNull();
  const left = Math.max(cardBox!.x, cmdBox!.x);
  const right = Math.min(cardBox!.x + cardBox!.width, cmdBox!.x + cmdBox!.width);
  const top = Math.max(cardBox!.y, cmdBox!.y);
  const bottom = Math.min(cardBox!.y + cardBox!.height, cmdBox!.y + cmdBox!.height);
  expect(right - left).toBeGreaterThan(0);
  expect(bottom - top).toBeGreaterThan(0);

  const point = { x: (left + right) / 2, y: (top + bottom) / 2 };
  expect(await input(page).evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), point)).toBe(true);

  await page.mouse.click(point.x, point.y);
  await page.keyboard.type("(3)");
  await expect(input(page)).toHaveValue("(3)");
}

test("1.09 Powers header stays interactive on hover", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await assertPowersHeaderInteractive(page, "hover");
});

test("1.09 Powers header stays interactive on focus", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop only");
  await assertPowersHeaderInteractive(page, "focus");
});

test("1.09 journal: 3-line minimum, grows with lines and viewport narrowing, shrinks on widen, persists across reload", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Story");
  const box = main(page).getByRole("textbox", { name: "Notes" });
  await expect(box).toHaveAttribute("rows", "3");

  const empty = await box.evaluate((el) => {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || 20;
    return { height: el.getBoundingClientRect().height, minExpected: lh * 3 };
  });
  expect(empty.height).toBeGreaterThanOrEqual(empty.minExpected);

  await box.click();
  await box.fill("Line 1\nLine 2\nLine 3\nLine 4\nLine 5");
  const fiveLines = (await box.boundingBox())!.height;
  expect(fiveLines).toBeGreaterThan(empty.height);
  const scroll = () => box.evaluate((el) => ({ top: el.scrollTop, view: el.clientHeight, all: el.scrollHeight, line: parseFloat(getComputedStyle(el).lineHeight) }));
  const five = await scroll();
  expect(five.all, "no scrollbar while every line fits").toBeLessThanOrEqual(five.view);

  // v1.12: it grows to 15 lines, then scrolls, and the line being typed stays in view.
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `Line ${i + 1}`).join("\n");
  await box.fill(lines(15));
  const fifteen = (await box.boundingBox())!.height;
  expect(fifteen).toBeGreaterThan(fiveLines);
  const full = await scroll();
  expect(full.all, "no scrollbar at 15 lines").toBeLessThanOrEqual(full.view);
  await box.fill(lines(40));
  expect((await box.boundingBox())!.height).toBeCloseTo(fifteen, 0);
  await box.press("Control+End");
  await box.press("Shift+Enter");
  await box.pressSequentially("the end");
  const end = await scroll();
  expect(end.all).toBeGreaterThan(end.view);
  expect(end.all - (end.top + end.view)).toBeLessThanOrEqual(end.line);
  await box.fill(lines(5));

  if (isPhone(testInfo)) {
    await box.press("Control+End");
    await box.press("Enter");
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(`${lines(5)}\n`);
    await box.press("Backspace");
    await box.blur();
  } else {
    await box.press("Enter");
  }
  await expect(box).not.toBeFocused();
  expect(await box.inputValue()).toBe("Line 1\nLine 2\nLine 3\nLine 4\nLine 5");

  await page.reload();
  await go(page, "Story");
  await expect(box).toHaveValue("Line 1\nLine 2\nLine 3\nLine 4\nLine 5");

  if (!isPhone(testInfo)) {
    const wrapText = "word ".repeat(80).trim();
    await box.fill(wrapText);
    const wide = (await box.boundingBox())!.height;
    await page.setViewportSize({ width: 780, height: 800 });
    const narrow = (await box.boundingBox())!.height;
    expect(narrow).toBeGreaterThan(wide);
    await page.setViewportSize({ width: 1280, height: 800 });
    const reWidened = (await box.boundingBox())!.height;
    expect(reWidened).toBeLessThanOrEqual(narrow);
    expect(reWidened).toBeGreaterThanOrEqual(empty.height - 1);
  }

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("1.09 predator: creation details float on desktop without blocking header, expand inline on phone, and keep card order", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Story");
  const card = main(page).getByRole("region", { name: "Predator Type" });
  const conv = main(page).getByRole("region", { name: "Convictions & Touchstones" });
  const adv = main(page).getByRole("region", { name: "Advantages" });
  expect((await conv.boundingBox())!.y).toBeLessThan((await card.boundingBox())!.y);
  expect((await card.boundingBox())!.y).toBeLessThan((await adv.boundingBox())!.y);

  const trigger = card.getByRole("button", { name: /Siren/ });
  const details = card.getByRole("region", { name: "Creation reference — not applied" });

  if (!isPhone(testInfo)) {
    const beforeH = (await card.boundingBox())!.height;
    await trigger.focus();
    await expect(details).toBeVisible();
    expect(Math.abs((await card.boundingBox())!.height - beforeH)).toBeLessThanOrEqual(1);
    await expect(details.getByRole("listitem").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    await trigger.blur();
    // 1.14: the description is on the name's line, but only the name opens the reference.
    const line = (await card.locator(".pred-line").boundingBox())!;
    await page.mouse.move(line.x + line.width / 2, line.y + 6);
    await expect(details).toBeHidden();
    await trigger.hover();
    await expect(details).toBeVisible();
    await trigger.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 80));
    const cmdBox = (await input(page).boundingBox())!;
    const pt = { x: cmdBox.x + cmdBox.width / 2, y: cmdBox.y + cmdBox.height / 2 };
    expect(await input(page).evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), pt)).toBe(true);
  } else {
    await trigger.click();
    await expect(details).toBeVisible();
    const line = (await card.locator(".pred-line").boundingBox())!;
    expect((await details.boundingBox())!.y).toBeGreaterThanOrEqual(line.y + line.height);
    await main(page).getByRole("heading", { name: "Story" }).hover();
    await expect(details).toBeVisible();
    await trigger.click();
    await expect(details).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("1.09 remove entry: unlock and spend can remove with confirmation and undo", async ({ page }) => {
  await withMarguerite(page);
  await go(page, "Story");
  await expect(main(page).getByRole("button", { name: /^Remove / })).toHaveCount(0);

  await toggleLock(page);
  await go(page, "Story");
  await main(page).getByRole("button", { name: "Remove Herd" }).click();
  const dlg = page.getByRole("dialog", { name: "Remove Herd?" });
  await expect(dlg.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(main(page).getByRole("region", { name: "Advantages" })).toContainText("Herd");

  await main(page).getByRole("button", { name: "Remove Herd" }).click();
  await page.getByRole("dialog", { name: "Remove Herd?" }).getByRole("button", { name: "Remove" }).click();
  await expect(main(page).getByRole("region", { name: "Advantages" })).not.toContainText("Herd");

  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Story");
  await main(page).getByRole("button", { name: "Remove Prey Exclusion (Mortals)" }).click();
  await page.getByRole("dialog", { name: "Remove Prey Exclusion (Mortals)?" }).getByRole("button", { name: "Remove" }).click();
  await expect(main(page).getByRole("region", { name: "Flaws" })).toContainText("1 dot");
  await expect(page.getByRole("banner")).toContainText("Spending XP · 0 left");

  await toggleLock(page);
  await input(page).fill("undo");
  await input(page).press("Enter");
  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Story");
  await expect(main(page).getByRole("region", { name: "Flaws" })).toContainText("Prey Exclusion (Mortals)");
  await expect(main(page).getByRole("region", { name: "Advantages" })).toContainText("Herd");
});

test("1.09 full Story workflow: edit, predator, remove, spend, notes, undo/redo, export and re-import", async ({ page }) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Story");

  // Edit Concept & pick Sandman
  const concept = main(page).getByRole("textbox", { name: "Concept" });
  await concept.fill("Nightclub archivist");
  await concept.press("Enter");
  await main(page).getByRole("combobox", { name: "Predator Type" }).selectOption("Sandman");
  await expect(main(page).getByRole("region", { name: "Predator Type" })).toContainText("Dexterity + Stealth");

  // Spend + take notes + remove flaw
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Story");
  await main(page).getByRole("textbox", { name: "Notes" }).fill("Met the Prince");
  await main(page).getByRole("button", { name: "Remove Prey Exclusion (Mortals)" }).click();
  await page.getByRole("dialog", { name: "Remove Prey Exclusion (Mortals)?" }).getByRole("button", { name: "Remove" }).click();

  await toggleLock(page);
  await input(page).fill("undo");
  await input(page).press("Enter");
  await input(page).fill("redo");
  await input(page).press("Enter");
  await go(page, "Story");
  await expect(main(page).getByRole("textbox", { name: "Notes" })).toHaveValue("Met the Prince");
  await expect(main(page).getByRole("region", { name: "Flaws" })).not.toContainText("Prey Exclusion (Mortals)");

  // Export and re-import preserves notes and receipts
  await go(page, "More");
  const dl = page.waitForEvent("download");
  await main(page).getByRole("button", { name: "Export .yaml" }).click();
  const path = await (await dl).path();
  const exported = readFileSync(path!, "utf8");
  expect(exported).toContain("Met the Prince");
  await importFile(page, { name: "reimport.yaml", mimeType: "text/yaml", buffer: Buffer.from(exported) });
  await expect(page.getByRole("status").filter({ hasText: "Replaced Marguerite Vale" })).toBeVisible();
  await go(page, "Story");
  await expect(main(page).getByRole("textbox", { name: "Notes" })).toHaveValue("Met the Prince");
  await expect(main(page).getByRole("region", { name: "Predator Type" })).toContainText("Sandman");
});

test("every page keeps one margin and a capped width (v1.09)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop-only viewport sweep");
  await page.goto("/");
  for (const width of [390, 1280, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    for (const tab of ["Core", "Powers", "Story", "Advance", "More"]) {
      await go(page, tab);
      await expectNoHorizontalScroll(page);
      const pad = await page.locator(".main").evaluate((el) => getComputedStyle(el).paddingLeft);
      expect(pad).toBe(width < 760 ? "20px" : "36px");
      if (width === 2560) {
        const metrics = await page.evaluate(() => {
          const main = document.querySelector(".main")!.getBoundingClientRect();
          const rail = document.querySelector(".rail")!.getBoundingClientRect();
          const log = document.querySelector(".log")!.getBoundingClientRect();
          return { width: main.width, leftGap: main.left - rail.right, rightGap: log.left - main.right };
        });
        expect(metrics.width).toBeLessThanOrEqual(790); // v1.10: the 1280 look, 718px and its margins
        expect(Math.abs(metrics.leftGap - metrics.rightGap)).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("trait columns are three or one, never two (v1.09)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "desktop-only viewport sweep");
  await page.goto("/");

  const columns = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".cols")].map((el) => {
        const kids = [...el.children] as HTMLElement[];
        const xs = new Set(kids.map((k) => Math.round(k.getBoundingClientRect().left)));
        const minW = Math.min(...kids.map((k) => k.getBoundingClientRect().width));
        return { count: xs.size, minW };
      }),
    );

  for (const width of [2560, 1600, 1280, 1100, 1000, 900, 800, 700, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoHorizontalScroll(page);
    const cols = await columns();
    expect(cols).toHaveLength(2);
    expect(cols[0].count).toBe(cols[1].count);
    expect([1, 3]).toContain(cols[0].count);
    if ([1600, 1280].includes(width)) expect(cols[0].count).toBe(3);
    if ([900, 390].includes(width)) expect(cols[0].count).toBe(1);
    if (cols[0].count === 3) {
      for (const c of cols) expect(c.minW).toBeGreaterThanOrEqual(200);
    }
  }

  // Larger browser font (20px) at 1280 with receipts open: 40rem is 800px (> ~666px), so 1 column, no scroll
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "20px";
  });
  await expectNoHorizontalScroll(page);
  const bigFontCols = await columns();
  expect(bigFontCols.map((c) => c.count)).toEqual([1, 1]);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });

  // Folded receipts at 1280: the centre keeps its size (v1.10)
  await page.getByRole("button", { name: /Receipts/ }).click();
  await expect(page.locator(".app")).toHaveClass(/rfold/);
  const foldedCols = await columns();
  expect(foldedCols.map((c) => c.count)).toEqual([3, 3]);
  const mainWidth = await page.locator(".main").evaluate((el) => el.getBoundingClientRect().width);
  expect(mainWidth).toBe(790);
});

const height = (page: Page, selector: string) =>
  page.locator(selector).filter({ visible: true }).first().evaluate((el) => el.getBoundingClientRect().height);
/** A plain main button; the first one on More is a delete button stretched to its row. */
const LOCK_BUTTON = "main .btn:text-is('Lock editing')";
const iconSize = (page: Page) => page.locator(".rail .ic").first().evaluate((el) => getComputedStyle(el).fontSize);

test("controls match the smaller text with a mouse (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "mouse sizes");
  await withMarguerite(page);
  await go(page, "Core");
  expect(await height(page, ".rail button[aria-current]")).toBe(36);
  expect(await height(page, ".go")).toBe(28);
  expect(await height(page, ".step button")).toBe(26);
  expect(await iconSize(page)).toBe("20px");
  await input(page).focus();
  expect(await height(page, ".chip")).toBe(28);
  await page.setViewportSize({ width: 1024, height: 768 });
  expect(await height(page, ".rail button[aria-current]")).toBe(52);
  await go(page, "More");
  expect(await height(page, LOCK_BUTTON)).toBe(32);
  expect(await height(page, "main .sw")).toBe(32);
  await toggleLock(page);
  await go(page, "Powers");
  expect(await height(page, ".choosers .btn")).toBe(28);
  await go(page, "Story");
  expect(await height(page, ".rm-btn")).toBe(26);
});

test("touch screens keep their control sizes (v1.10)", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "Chromium touch emulation");
  await page.goto("/");
  await go(page, "More");
  expect(await iconSize(page)).toBe("20px");
  for (const width of [412, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await height(page, LOCK_BUTTON)).toBeGreaterThanOrEqual(40);
  }
  expect(await height(page, ".rail button[aria-current]")).toBe(62);
});

test("Story's Remove button is easy to tap on a phone (v1.10)", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "phone tap size");
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Story");
  expect(await height(page, ".rm-btn")).toBeGreaterThanOrEqual(44);
});

const PAGE_NAMES = ["Core", "Powers", "Story", "Advance", "More"];
const railWidth = (page: Page) => page.locator(".rail").evaluate((el) => el.getBoundingClientRect().width);

/** Opens the app with each side column open or folded, as this device would remember it. */
async function openFolded(page: Page, { rail, receipts }: { rail: boolean; receipts: boolean }) {
  await page.evaluate(
    ([r, l]) => {
      localStorage.setItem("kk.rail", r);
      localStorage.setItem("kk.receipts", l);
    },
    [rail ? "closed" : "open", receipts ? "closed" : "open"],
  );
  await page.reload();
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
}

/** The centre's content width, and the gaps from it to the side columns (or to the window's edge). */
const centre = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector(".main")!;
    const box = main.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(main).paddingLeft);
    const log = document.querySelector(".log")!.getBoundingClientRect();
    const right = log.width > 0 ? log.left : document.documentElement.clientWidth;
    return {
      content: box.width - 2 * pad,
      left: box.left + pad - document.querySelector(".rail")!.getBoundingClientRect().right,
      right: right - (box.right - pad),
      log: log.width,
    };
  });

test("the left column folds to icons (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side column only");
  await page.goto("/");
  const arrow = page.getByRole("button", { name: "Page names" });
  expect(await railWidth(page)).toBe(160);
  await arrow.click();
  expect(await railWidth(page)).toBe(64);
  await page.setViewportSize({ width: 1024, height: 768 });
  expect(await railWidth(page)).toBe(64);
  expect(await height(page, ".rail button[aria-current]")).toBe(36);
  await arrow.click();
  expect(await railWidth(page)).toBe(84);
});

test("folded, a page's name shows on hover and keyboard focus, above the page (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side column only");
  await page.goto("/");
  await page.getByRole("button", { name: "Page names" }).click();
  const button = nav(page).getByRole("button", { name: "Powers" });
  const label = button.locator(".lb");
  await expect(label).toHaveCSS("opacity", "0");
  await button.hover();
  await expect(label).toHaveCSS("opacity", "1");
  const onTop = await label.evaluate((el) => {
    el.style.pointerEvents = "auto";
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    el.style.pointerEvents = "";
    return hit === el;
  });
  expect(onTop).toBe(true);
  await page.mouse.move(640, 500);
  await expect(label).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "Page names" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await expect(label).toHaveCSS("opacity", "1");
});

for (const width of [1280, 1440, 2560]) {
  test(`the centre keeps its 1280 look at ${width}, whatever is folded (v1.10)`, async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), "side columns only");
    await page.setViewportSize({ width, height: 900 });
    await withMarguerite(page);
    for (const rail of [false, true]) {
      for (const receipts of [false, true]) {
        await openFolded(page, { rail, receipts });
        for (const name of PAGE_NAMES) {
          await go(page, name);
          const at = `${name}, left ${rail ? "folded" : "open"}, receipts ${receipts ? "folded" : "open"}`;
          const c = await centre(page);
          expect(c.content, at).toBe(718);
          expect(Math.abs(c.left - c.right), at).toBeLessThanOrEqual(1);
          await expectNoHorizontalScroll(page);
        }
      }
    }
  });
}

test("Core keeps its 1280 arrangement down to 1025 and uses one column at 1024 (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side columns only");
  await withMarguerite(page);
  await go(page, "Core");
  const layout = () =>
    page.evaluate(() => {
      const width = (s: string) => document.querySelector(s)!.getBoundingClientRect().width;
      return {
        columns: getComputedStyle(document.querySelector(".cols")!).gridTemplateColumns.split(" ").length,
        hungerNarrower: width(".main .grid>.card:nth-child(1)") < width(".main .grid>.card:nth-child(2)") - 10,
      };
    });
  for (const width of [1279, 1240, 1200, 1199, 1100, 1025]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await layout(), String(width)).toEqual({ columns: 3, hungerNarrower: true });
    await expectNoHorizontalScroll(page);
  }
  expect(await centre(page)).toMatchObject({ content: 643, log: 250 });
  await page.setViewportSize({ width: 1024, height: 800 });
  expect(await layout()).toEqual({ columns: 1, hungerNarrower: false });
});

test("the clan name always shows, shrinking before the page buttons do (v1.11)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side column only");
  await page.goto("/");
  const text = TEXT.replace(/^clan: .*$/m, "clan: Ministry"); // the longest name
  await importFile(page, { name: "ministry.yaml", mimeType: "application/yaml", buffer: Buffer.from(text) });
  await expect(page.locator("html")).toHaveAttribute("data-clan", "ministry");
  const sign = page.locator(".sig .mark");
  const more = nav(page).getByRole("button", { name: "More" });
  for (const [width, height, button] of [[1280, 800, 36], [1280, 600, 36], [1280, 500, 36], [1024, 700, 52], [1024, 500, 52]]) {
    await page.setViewportSize({ width, height });
    const s = (await sign.boundingBox())!, m = (await more.boundingBox())!, at = `${width}x${height}`;
    expect(s.height, at).toBeGreaterThan(70);
    expect(s.y, at).toBeGreaterThanOrEqual(m.y + m.height);
    expect(s.y + s.height, at).toBeLessThanOrEqual(height);
    expect(m.height, at).toBeCloseTo(button, 0);
    if (height === 800) expect(s.height).toBeCloseTo(260, 0);
  }
  await page.setViewportSize({ width: 1280, height: 320 });
  const m = (await more.boundingBox())!;
  expect(m.y + m.height).toBeLessThanOrEqual(320);
});

test("a clan the app doesn't know: its sign still hides in a short window (v1.11)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side column only");
  await page.goto("/");
  const text = TEXT.replace(/^clan: .*$/m, "clan: Salubri Antitribu");
  await importFile(page, { name: "odd.yaml", mimeType: "application/yaml", buffer: Buffer.from(text) });
  await expect(page.getByText("Open all night")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 600 });
  await expect(page.getByText("Open all night")).toBeHidden();
});

test("a phone-width window ignores the fold (v1.10)", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("kk.rail", "closed"));
  await page.reload();
  await page.setViewportSize({ width: 412, height: 800 });
  await expect(page.locator(".app")).toHaveClass(/nfold/);
  await expect(page.locator(".rail-t")).toBeHidden();
  for (const name of PAGE_NAMES) {
    const label = nav(page).getByRole("button", { name }).locator(".lb");
    await expect(label).toBeVisible();
    await expect(label).toHaveCSS("opacity", "1");
  }
  expect(await height(page, ".rail button[aria-current]")).toBe(54);
});

test("unlocked Discipline dots stay inside their cards in a narrow centre (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side columns only");
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Powers");
  for (const width of [1025, 1044, 1064, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const spill = await page.locator(".card.lit").evaluateAll((cards) =>
      Math.max(...cards.map((c) => c.querySelector(".dots")!.getBoundingClientRect().right - c.getBoundingClientRect().right)),
    );
    expect(spill, String(width)).toBeLessThan(0);
  }
});

test("a one-line receipt keeps its roll's name in the narrow receipts column (v1.10)", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "side columns only");
  await page.goto("/");
  await page.setViewportSize({ width: 1100, height: 800 });
  for (const roll of ["(14)", "(6)"]) {
    await input(page).fill(roll);
    await input(page).press("Enter");
  }
  const name = page.locator(".log .mini .mi").first();
  await expect(name).toHaveText("(14)");
  expect(await name.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(60);
  expect(await page.locator(".log").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("folded on a touch screen, a page's name doesn't stay after a tap (v1.10)", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "Chromium touch emulation");
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await page.getByRole("button", { name: "Page names" }).tap();
  const button = nav(page).getByRole("button", { name: "Powers" });
  await button.tap();
  await expect(button).toHaveAttribute("aria-current", "page");
  await page.waitForTimeout(300); // past the label's fade
  await expect(button.locator(".lb")).toHaveCSS("opacity", "0");
});

test("v1.12: the Willpower preview and odds fit the screen", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Core");
  const preview = page.getByTestId("dice-preview");
  const chip = page.getByRole("group", { name: "Quick rolls" }).getByRole("button", { name: "Willpower" });
  const fits = async () => {
    await expect(preview).toHaveClass(/\bon\b/);
    await expect(preview).toHaveCSS("opacity", "1");
    const box = (await preview.boundingBox())!, size = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    if (isPhone(testInfo)) expect(box.y + box.height).toBeLessThanOrEqual((await input(page).boundingBox())!.y);
    await expectNoHorizontalScroll(page);
  };

  await input(page).fill("(dex, stealth) bs + diff 9");
  await expect(preview).toContainText("Counts the 5 in 10 chance that Hunger rises first.");
  await fits();

  await input(page).fill("(dex, stealth) diff 9");
  await input(page).press("Enter");
  await input(page).focus();
  await chip.click();
  await expect(input(page)).toHaveValue(/^willpower( \d)*\s?$/);
  await expect(input(page)).toBeFocused();
  // Real dice: when no normal die failed, the pop-up says so instead.
  await expect(preview).toContainText(/Rerolling.*Success|No failed normal dice/);
  await fits();
  await input(page).fill("willpower 1");
  await expect(preview).toContainText(/Keeping.*Rerolling.*Success \S+.*Failure/);
  await fits();
});

test("v1.12: the × shows on mouse hover and only it catches clicks", async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), "needs a mouse");
  await withMarguerite(page);
  await go(page, "Core");
  await page.mouse.move(5, 5);
  await input(page).fill("(dex, stealth) diff 3");
  const preview = page.getByTestId("dice-preview");
  const x = preview.locator(".pv-x");
  await expect(preview).toHaveCSS("opacity", "1");
  await expect(x).toHaveCSS("opacity", "0");
  await expect(x).toHaveCSS("pointer-events", "none");

  const box = (await preview.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await expect(x).toHaveCSS("opacity", "1");
  expect(await page.evaluate(([a, b]) => document.elementFromPoint(a, b)?.closest(".pv") ?? null, [cx, cy])).toBeNull();

  const b = (await x.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect(x).toHaveCSS("opacity", "1");
  await page.mouse.down();
  await page.mouse.up();
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  await expect(preview).not.toHaveClass(/\bon\b/);
});

test("v1.13: a double-click or a hold opens a skill's specialties", async ({ page }, testInfo) => {
  const phone = isPhone(testInfo);
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Core");
  const skill = (name: string) => page.locator(".tn.edit", { hasText: name });
  const dialog = page.getByRole("dialog");

  // One click isn't enough; two are.
  const performance = skill("Performance");
  await performance.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await performance.click();
  await page.waitForTimeout(450);
  await expect(dialog).toHaveCount(0);
  if (phone) {
    await performance.tap();
    await performance.tap();
  } else await performance.dblclick();
  await expect(dialog).toHaveAccessibleName("Performance specialties");

  const box = (await dialog.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  await expectNoHorizontalScroll(page);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  if (phone) {
    await expectTapTargets(page, "[role=dialog] button, [role=dialog] input", 44);
    // The × is narrower in some systems' fonts (43px wide on Linux), so its width is set, not left to the font.
    await expect(dialog.getByRole("button", { name: "Close" })).toHaveCSS("min-width", "44px");
  }

  // One suggestion (any that needs no finishing) and one typed.
  const suggestion = dialog.locator(".sugg button").filter({ hasNotText: "(specific" }).first();
  const name = (await suggestion.textContent())!;
  await suggestion.click();
  await dialog.getByRole("textbox", { name: "Your own specialty" }).fill("Shadow puppets: Rome");
  await dialog.getByRole("textbox", { name: "Your own specialty" }).press("Enter");
  await expect(dialog.locator(".lst li")).toHaveCount(3);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(performance).toContainText(`Singing, ${name}, Shadow puppets: Rome`);
  await page.reload();
  await go(page, "Core");
  await expect(performance).toContainText(`Singing, ${name}, Shadow puppets: Rome`);

  // A hold opens it too, and letting go presses nothing.
  const craft = skill("Craft");
  await craft.scrollIntoViewIfNeeded();
  const at = (await craft.boundingBox())!;
  await page.mouse.move(at.x + 20, at.y + at.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await expect(dialog).toHaveAccessibleName("Craft specialties");
  await page.mouse.up();
  await expect(dialog).toContainText("None yet.");
  await dialog.getByRole("button", { name: "Close" }).click();

  // Moving away during a press (a scroll, a drag) opens nothing.
  await page.mouse.move(at.x + 20, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + 20, at.y + at.height / 2 + 30, { steps: 4 });
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expect(dialog).toHaveCount(0);
});

test("v1.13: a finger's hold opens a skill's specialties, a scroll doesn't", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "Chromium touch events");
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Core");
  const craft = page.locator(".tn.edit", { hasText: "Craft" });
  await craft.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const at = (await craft.boundingBox())!;
  const x = at.x + 20;
  const y = at.y + at.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const dialog = page.getByRole("dialog");

  const before = await page.evaluate(() => scrollY);
  await touch("touchStart", [{ x, y }]);
  for (let i = 1; i <= 8; i++) await touch("touchMove", [{ x, y: y - i * 12 }]);
  await page.waitForTimeout(600);
  await touch("touchEnd", []);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before);
  await expect(dialog).toHaveCount(0);

  await craft.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await touch("touchStart", [{ x, y }]);
  await page.waitForTimeout(650);
  await expect(dialog).toHaveAccessibleName("Craft specialties");
  await touch("touchEnd", []);
  await page.waitForTimeout(200);
  await expect(dialog).toContainText("None yet.");
});

test("v1.13: add and remove a conviction with its touchstone", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Story");
  const card = main(page).getByRole("region", { name: "Convictions & Touchstones" });
  await card.getByRole("button", { name: "Add a conviction" }).click();
  await expect(card.getByRole("textbox", { name: "Conviction" })).toBeFocused();
  if (isPhone(testInfo)) await expectTapTargets(page, ".add-form input, .add-form button", 44);
  const long = "N".repeat(120);
  await card.getByRole("textbox", { name: "Conviction" }).fill(long);
  await card.getByRole("textbox", { name: "Touchstone (optional)" }).fill("E".repeat(120));
  await card.getByRole("button", { name: "Add", exact: true }).click();
  await expect(card.getByRole("listitem")).toHaveCount(3);
  await expectNoHorizontalScroll(page);
  expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  if (isPhone(testInfo)) await expectTapTargets(page, ".card > .choosers button, .rm-btn", 44);

  await page.reload();
  await go(page, "Story");
  await expect(card.getByRole("listitem").last()).toContainText(`${long}Touchstone: E`);
  await card.getByRole("button", { name: `Remove ${long}` }).click();
  await page.getByRole("dialog", { name: "Remove this conviction?" }).getByRole("button", { name: "Remove" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(2);
});

test("v1.13: buy an advantage and take a flaw while spending XP", async ({ page }, testInfo) => {
  await page.goto("/");
  const rich = TEXT.replace(/earned: \d+, spent: \d+/, "earned: 24, spent: 15");
  await importFile(page, { name: "marguerite.yaml", mimeType: "text/yaml", buffer: Buffer.from(rich) });
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
  await toggleLock(page);
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Story");
  const advantages = main(page).getByRole("region", { name: "Advantages" });
  const flaws = main(page).getByRole("region", { name: "Flaws" });
  const long = "H".repeat(60);

  await advantages.getByRole("button", { name: "Add an advantage" }).click();
  await advantages.getByRole("combobox", { name: "Type" }).selectOption("Background");
  await advantages.getByRole("textbox", { name: "Name" }).fill(long);
  await advantages.getByRole("button", { name: "More dots" }).click();
  await expect(advantages.getByRole("status")).toHaveText("Costs 6 XP · 3 left after");
  if (isPhone(testInfo)) {
    await expectTapTargets(page, ".add-form input, .add-form select, .add-form .btn", 44);
    await expectTapTargets(page, ".add-form .dot-step button", 44);
  }
  await expectNoHorizontalScroll(page);
  await advantages.getByRole("button", { name: "Add", exact: true }).click();
  await flaws.getByRole("button", { name: "Add a flaw" }).click();
  await flaws.getByRole("textbox", { name: "Name" }).fill("Stalker");
  await flaws.getByRole("button", { name: "Add", exact: true }).click();
  await expectNoHorizontalScroll(page);
  for (const card of [advantages, flaws]) expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByRole("banner")).toContainText("Spending XP · 3 left");

  await go(page, "Advance");
  const session = main(page).getByRole("region", { name: "This session" });
  await expect(session.getByRole("listitem")).toHaveText([`${long} 0 → 2 · 6 XP`, "Flaw: Stalker 0 → 1 · 0 XP"]);
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await toggleLock(page);
  await page.reload();
  await go(page, "Story");
  await expect(advantages.getByRole("listitem").filter({ hasText: long })).toContainText("bought with XP");
  await expect(flaws.getByRole("listitem").filter({ hasText: "Stalker" })).toContainText("gained in play");

  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(advantages).not.toContainText(long);
  await expect(flaws).not.toContainText("Stalker");
  await go(page, "Advance");
  await expect(main(page).getByRole("region", { name: "Left" })).toContainText("9");
});

test("v1.14: a generation sets the Blood Potency limits, and undo takes both back", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await toggleLock(page);
  await go(page, "Powers");
  const generation = main(page).getByRole("region", { name: "Generation" });
  const potency = main(page).getByRole("region", { name: "Blood Potency" });
  await generation.getByRole("combobox", { name: "Generation" }).selectOption("8");
  await expect(generation).toContainText("Blood Potency 2 to 6");
  await expect(potency.locator(".huge")).toHaveText("2");
  await expect(potency.getByRole("button", { name: "Lower Blood Potency" })).toBeDisabled();
  if (isPhone(testInfo)) await expectTapTargets(page, ".gen select", 44);
  await expectNoHorizontalScroll(page);
  await toggleLock(page);
  await page.reload();
  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Powers");
  await expect(generation).toContainText("12th");
  await expect(potency.locator(".huge")).toHaveText("1");
});

test("v1.14: a tap on a Discipline's name joins the roll, and the reference cards stay folded", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Powers");
  await main(page).getByRole("button", { name: "Presence", exact: true }).click();
  await expect(input(page)).toHaveValue("(presence)");
  await main(page).getByRole("button", { name: "Auspex", exact: true }).click();
  await expect(input(page)).toHaveValue("(presence, auspex)");
  await expect(nav(page).getByRole("button", { name: "Powers" })).toHaveAttribute("aria-current", "page");
  if (isPhone(testInfo)) await expectTapTargets(page, ".dadd", 44);
  await expectNoHorizontalScroll(page);
  await input(page).fill("");

  for (const [name, on] of [["Command Shortcuts", "Core"], ["Command Key", "More"], ["Trait costs", "Advance"]]) {
    await go(page, on);
    const heading = main(page).getByRole("region", { name }).getByRole("button", { name });
    await heading.click();
    await expect(heading).toHaveAttribute("aria-expanded", "false");
    await page.reload();
    await go(page, on);
    await expect(heading).toHaveAttribute("aria-expanded", "false");
    await expectNoHorizontalScroll(page);
  }
});

test("v1.14: an advantage and a flaw join a roll", async ({ page }, testInfo) => {
  await withMarguerite(page);
  await go(page, "Story");
  await main(page).getByRole("button", { name: "Resources", exact: true }).click();
  await main(page).getByRole("button", { name: "Enemy (Rival Singer)", exact: true }).click();
  await expect(input(page)).toHaveValue("(resources, enemy)");
  if (isPhone(testInfo)) await expectTapTargets(page, ".advn", 44);
  await expectNoHorizontalScroll(page);
  await input(page).press("Enter");
  // 2 dots less 1: one die, with both named in full.
  const parts = page.getByText("Resources 2 + Enemy (Rival Singer) −1 = 1 dice").filter({ visible: true });
  await go(page, "Core");
  await expect(parts.first()).toBeVisible();
  await page.reload();
  await input(page).fill("reroll");
  await input(page).press("Enter");
  await expect(parts.first()).toBeVisible();
});

test("v1.14: change an advantage's name and dots, then its dots while spending", async ({ page }, testInfo) => {
  await page.goto("/");
  const rich = TEXT.replace(/earned: \d+, spent: \d+/, "earned: 24, spent: 15");
  await importFile(page, { name: "marguerite.yaml", mimeType: "text/yaml", buffer: Buffer.from(rich) });
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
  await toggleLock(page);
  await go(page, "Story");
  const long = "H".repeat(60);
  const dialog = page.getByRole("dialog", { name: "Edit Background" });
  const name = (n: string) => main(page).getByRole("button", { name: n, exact: true });

  await name("Resources").dblclick();
  await dialog.getByRole("textbox", { name: "Name" }).fill(long);
  await dialog.getByRole("button", { name: "Save name" }).click();
  await dialog.getByRole("button", { name: "More dots" }).click();
  await expect(dialog.getByRole("img", { name: "3 dots" })).toBeVisible();
  if (isPhone(testInfo)) await expectTapTargets(page, ".pick .dot-step button, .pick .btn, .pick .story-in", 44);
  await expectNoHorizontalScroll(page);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(name(long)).toBeFocused();
  if (isPhone(testInfo)) await expectTapTargets(page, ".advn", 44);
  await expectNoHorizontalScroll(page);

  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Story");
  await name(long).dblclick();
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  for (let i = 0; i < 3; i++) await dialog.getByRole("button", { name: "More dots" }).click();
  await expect(dialog.getByRole("status")).toHaveText("3 → 6 dots costs 9 XP · 0 XP left");
  await expect(dialog).toContainText("6 dots");
  await expect(dialog).not.toContainText("the most");
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await toggleLock(page);
  await page.reload();

  await input(page).fill("undo");
  await input(page).press("Enter");
  await go(page, "Story");
  const row = main(page).getByRole("listitem").filter({ hasText: long });
  await expect(row.getByRole("img", { name: "3 dots" })).toBeVisible();
  await input(page).fill("undo");
  await input(page).press("Enter");
  await expect(main(page).getByRole("listitem").filter({ hasText: "Resources" }).getByRole("img", { name: "2 dots" })).toBeVisible();
});

test("v1.14: a free first specialty, then a paid one", async ({ page }, testInfo) => {
  await page.goto("/");
  const rich = TEXT.replace(/earned: \d+, spent: \d+/, "earned: 45, spent: 15").replace("  academics: 1", "  academics: 2");
  await importFile(page, { name: "marguerite.yaml", mimeType: "text/yaml", buffer: Buffer.from(rich) });
  await expect(page.getByRole("banner")).toContainText("Marguerite Vale");
  await toggleLock(page);
  await go(page, "Advance");
  await main(page).getByRole("button", { name: "Spend experience" }).click();
  await go(page, "Core");
  const dialog = page.getByRole("dialog", { name: "Academics specialties" });
  await main(page).getByRole("button", { name: /^Academics/ }).first().dblclick();
  const box = dialog.getByRole("textbox", { name: "Your own specialty" });
  await expect(dialog.getByRole("status")).toHaveText("The first Academics specialty is free · 30 XP left");
  await box.fill("Poetry");
  await box.press("Enter");
  await expect(page.getByRole("banner")).toContainText("Spending XP · 30 left");
  await expect(dialog.getByRole("status")).toHaveText("The next one costs 3 XP · 30 XP left");
  await box.fill("Law");
  await box.press("Enter");
  await expect(page.getByRole("banner")).toContainText("Spending XP · 27 left");
  await expect(dialog).toContainText("2 of 2. Academics holds one specialty per dot; raise it to add another.");
  await expect(box).toBeDisabled();
  if (isPhone(testInfo)) await expectTapTargets(page, ".pick .rm-btn", 44);
  await expectNoHorizontalScroll(page);
});

test("v2.0: a whole character survives play, editing, an export, an empty browser and an import", async ({ page }) => {
  test.slow();
  const sink = readFileSync(join(__dirname, "../../schema/sheet-fixtures/kitchen-sink/input.yaml"));
  await page.goto("/");
  await importFile(page, { name: "ilse.yaml", mimeType: "text/yaml", buffer: sink });
  await expect(page.getByRole("banner")).toContainText("Ilse Brandt");

  await go(page, "Core");
  await main(page).getByRole("button", { name: /^Health box 3/ }).click();
  await input(page).fill("(wits, occult) diff 3 + specialty");
  await input(page).press("Enter");
  await expect(page.locator("article.rc").filter({ visible: true }).first()).toContainText("No.0005");

  await toggleLock(page);
  await go(page, "Core");
  await main(page).getByRole("button", { name: "Set Stealth to 3" }).click();
  const stealth = page.locator(".tn.edit", { hasText: "Stealth" });
  await stealth.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await stealth.dblclick();
  await page.getByRole("textbox", { name: "Your own specialty" }).fill('Stacks: "after hours"');
  await page.getByRole("textbox", { name: "Your own specialty" }).press("Enter");
  await page.keyboard.press("Escape");
  await go(page, "Story");
  await main(page).getByRole("button", { name: "Add a conviction" }).click();
  await main(page).getByRole("textbox", { name: "Conviction", exact: true }).fill("Return what I borrow # always");
  await main(page).getByRole("textbox", { name: "Touchstone (optional)" }).fill("Jonas");
  await main(page).getByRole("button", { name: "Add", exact: true }).click();
  await main(page).getByRole("textbox", { name: "Notes" }).fill("Night two:\n\n- the wing is open 💀");
  await toggleLock(page);

  /** What every page shows about the character. */
  const pages = async () => {
    const shown: Record<string, string> = {};
    for (const name of ["Core", "Powers", "Story", "Advance"]) {
      await go(page, name);
      const fields = await main(page).locator("input, textarea, select").evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value));
      shown[name] = `${await main(page).innerText()}\n${fields.join("\n")}`;
    }
    await go(page, "More");
    shown.More = await page.locator(".chars .cur").innerText();
    return shown;
  };
  const download = async () => {
    await go(page, "More");
    const [file] = await Promise.all([page.waitForEvent("download"), main(page).getByRole("button", { name: "Export .yaml" }).click()]);
    return readFileSync((await file.path())!, "utf8");
  };

  const before = await pages();
  const exported = await download();
  expect(exported).toContain("- the wing is open 💀");

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("banner")).toContainText("New character");
  await importFile(page, { name: "ilse-brandt.yaml", mimeType: "text/yaml", buffer: Buffer.from(exported) });
  await expect(page.getByRole("banner")).toContainText("Ilse Brandt");
  expect(await pages()).toEqual(before);
  expect(await download()).toBe(exported);
});

test("v2.0: notes on Core, and the switch on More turns them off for good", async ({ page }) => {
  await withMarguerite(page);
  const block = page.getByRole("region", { name: "Notes on your file" });
  await go(page, "Core");
  await expect(block).toContainText("Obfuscate is out of clan for Toreador");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await go(page, "More");
  const sw = page.getByRole("switch", { name: "Notes on Your File" });
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(sw).not.toBeChecked();
  await page.reload();
  await go(page, "Core");
  await expect(page.getByRole("heading", { name: /^Skills/ })).toBeVisible();
  await expect(block).toHaveCount(0);
});

test("v2.0: a first visit opens a locked Thin-blood, and choosing a clan gives Blood Potency 1", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner")).toContainText("New character");
  await expect(page.getByRole("banner")).toContainText(/thin-blood/i);
  await expect(page.getByRole("region", { name: "Notes on your file" })).toHaveCount(0);
  await toggleLock(page);
  await go(page, "Story");
  await page.getByRole("combobox", { name: /clan/i }).selectOption({ label: "Brujah" });
  await go(page, "Powers");
  await expect(page.getByRole("region", { name: "Blood Potency" }).locator(".huge")).toHaveText("1");
});
