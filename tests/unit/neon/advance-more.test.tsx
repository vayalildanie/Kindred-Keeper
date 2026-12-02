import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { CREDITS } from "@/config/site";
import * as download from "@/lib/download";
import { listSheets, loadText, setLocked } from "@/lib/storage/sheets";
import { MARGUERITE, seedMarguerite } from "./helpers";
import { as104 } from "../sheet/open";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

async function open(pageName: string) {
  render(<NeonShell />);
  await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: pageName }));
  return screen.getByRole("main");
}
const yamlFile = (text: string, name = "c.yaml") => new File([text], name, { type: "text/yaml" });

describe("Advance page", () => {
  it("+ on experience earned stores it", async () => {
    const key = seedMarguerite();
    const main = await open("Advance");
    await userEvent.click(within(main).getByRole("button", { name: "Raise experience earned" }));
    expect(loadText(key)).toContain("experience: { earned: 16, spent: 15 }");
    expect(within(main).getByRole("region", { name: "Left" })).toHaveTextContent("1");
  });

  it("shows overspent experience", async () => {
    seedMarguerite(MARGUERITE.replace("experience: { earned: 15, spent: 15 }", "experience: { earned: 3, spent: 5 }"));
    const main = await open("Advance");
    expect(within(main).getByRole("region", { name: "Left" })).toHaveTextContent("-2");
    expect(within(main).getByRole("region", { name: "Left" })).toHaveTextContent("overspent");
    expect(within(main).getByRole("region", { name: "Raise a stat" })).toHaveTextContent("Spending experience in the app comes later.");
  });
});

describe("More page", () => {
  it("import of a file that does not open shows the line and stores nothing", async () => {
    seedMarguerite();
    const main = await open("More");
    await userEvent.upload(within(main).getByLabelText("Import .yaml"), yamlFile("name: A\nclan: B\nskills:\n\tbrawl: 1\n"));
    expect(await within(main).findByRole("alert")).toHaveTextContent("line 4");
    expect(listSheets()).toHaveLength(1);
  });

  it("import of a new file switches to it and lists warnings", async () => {
    seedMarguerite();
    const main = await open("More");
    await userEvent.upload(within(main).getByLabelText("Import .yaml"), yamlFile(as104("name: Bo\nclan: Gangrel\nskills:\n  hacking: 1\n")));
    expect(await within(main).findByRole("status")).toHaveTextContent("Imported Bo");
    expect(within(main).getByRole("status")).toHaveTextContent("hacking");
    expect(screen.getByRole("banner")).toHaveTextContent("Bo");
    expect(listSheets()).toHaveLength(2);
  });

  it("a renamed file asks, and New character keeps both", async () => {
    seedMarguerite();
    const main = await open("More");
    const renamed = MARGUERITE.replace("name: Marguerite Vale", "name: Margot");
    await userEvent.upload(within(main).getByLabelText("Import .yaml"), yamlFile(renamed));
    const ask = await within(main).findByRole("alertdialog", { name: "Same character renamed, or a new one?" });
    await userEvent.click(within(ask).getByRole("button", { name: "New character" }));
    expect(listSheets().map((s) => s.name).sort()).toEqual(["Margot", "Marguerite Vale"]);
  });

  it("export downloads the stored text unchanged", async () => {
    const key = seedMarguerite();
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    const main = await open("More");
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    expect(spy).toHaveBeenCalledWith("marguerite-vale.yaml", loadText(key), "text/yaml");
  });

  it("switches characters and deletes with confirmation", async () => {
    seedMarguerite();
    const main = await open("More");
    await userEvent.click(within(main).getByRole("button", { name: "New character" }));
    expect(screen.getByRole("banner")).toHaveTextContent("New character");
    await userEvent.click(within(main).getByRole("button", { name: /^Marguerite Vale/ }));
    expect(screen.getByRole("banner")).toHaveTextContent("Marguerite Vale");
    await userEvent.click(within(main).getByRole("button", { name: "Delete New character" }));
    const ask = within(main).getByRole("alertdialog", { name: "Delete New character?" });
    await userEvent.click(within(ask).getByRole("button", { name: "Delete" }));
    expect(listSheets().map((s) => s.name)).toEqual(["Marguerite Vale"]);
  });

  it("locked: experience earned can't change (v1.01)", async () => {
    setLocked(true);
    const key = seedMarguerite();
    const main = await open("Advance");
    expect(within(main).getByRole("button", { name: "Raise experience earned" })).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "xp +3{Enter}");
    expect(loadText(key)).toContain("experience: { earned: 15, spent: 15 }");
    expect(screen.getByRole("complementary", { name: "Roll results" })).toHaveTextContent("Unlock editing");
  });

  it("export leaves roll history out unless the box is ticked (v1.01)", async () => {
    const key = seedMarguerite();
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    const main = await open("More");
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "6{Enter}");
    const box = within(main).getByRole("checkbox", { name: "Include roll history" });
    expect(box).not.toBeChecked();
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    expect(spy).toHaveBeenLastCalledWith("marguerite-vale.yaml", loadText(key), "text/yaml");
    await userEvent.click(box);
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    const text = spy.mock.lastCall![1];
    expect(text.startsWith(loadText(key)!)).toBe(true);
    expect(text).toMatch(/^# --- Roll history/m);
    expect(text).toMatch(/# \d\d:\d\d  6  →/);
  });

  it("the lock toggle locks editing", async () => {
    seedMarguerite();
    const main = await open("More");
    await userEvent.click(within(main).getByRole("button", { name: "Lock editing" }));
    expect(within(main).getByRole("button", { name: "Lock editing" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("kk.locked")).toBe("1");
  });

  it("shows the Dark Pack notice verbatim beside the official Dark Pack logo", async () => {
    seedMarguerite();
    const main = await open("More");
    const legal = within(main).getByRole("region", { name: "Dark Pack" });
    expect(legal.querySelector(".notice")?.textContent).toBe(CREDITS.darkPack.text);
    expect(within(legal).getByRole("img", { name: "Dark Pack logo" })).toHaveAttribute("src", "/dark-pack/dark-pack-logo.webp");
    expect(existsSync(join(process.cwd(), "public/dark-pack/dark-pack-logo.webp"))).toBe(true);
    expect(main).toHaveTextContent("Kindred-Keeper version 1.04");
    expect(main).toHaveTextContent("Re-importing a file with the same id replaces that character.");
  });

  it("offers the template, identical to templates/character.yaml", async () => {
    seedMarguerite();
    const main = await open("More");
    expect(within(main).getByRole("link", { name: "Download the template" })).toHaveAttribute("href", "/character-template.yaml");
    const a = readFileSync(join(process.cwd(), "templates/character.yaml"), "utf8").replace(/\r\n/g, "\n");
    const b = readFileSync(join(process.cwd(), "public/character-template.yaml"), "utf8").replace(/\r\n/g, "\n");
    expect(b).toBe(a);
  });
});

describe("old-format notice (Review Focus 5)", () => {
  it("offers the old data, keeps it until dismissed, then removes it", async () => {
    seedMarguerite();
    localStorage.setItem("kk.doc.x", '{"name":"Old Ana"}');
    localStorage.setItem("kk.characters", JSON.stringify([{ id: "x", name: "Old Ana" }]));
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    render(<NeonShell />);
    const notice = screen.getByRole("region", { name: "Characters from the old format" });
    await userEvent.click(within(notice).getByRole("button", { name: "Download old data" }));
    expect(spy).toHaveBeenCalledWith("kindredkeeper-old-characters.json", '[{"name":"Old Ana"}]', "application/json");
    expect(localStorage.getItem("kk.doc.x")).not.toBeNull();
    await userEvent.click(within(notice).getByRole("button", { name: "Dismiss" }));
    expect(localStorage.getItem("kk.doc.x")).toBeNull();
    expect(screen.queryByRole("region", { name: "Characters from the old format" })).toBeNull();
  });
});

describe("characters saved before 1.04", () => {
  it("names them, offers each as a .yaml download, then removes them", async () => {
    seedMarguerite();
    localStorage.setItem("kk.sheet.old-1", "sheet: kindredkeeper/1\nname: Old Ana\nclan: Brujah\n");
    const index = JSON.parse(localStorage.getItem("kk.sheet.index")!);
    localStorage.setItem("kk.sheet.index", JSON.stringify([...index, { storageKey: "kk.sheet.old-1", id: "kk-111111", name: "Old Ana" }]));
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    render(<NeonShell />);
    const notice = screen.getByRole("region", { name: "Characters from before 1.04" });
    expect(notice).toHaveTextContent(
      "1 saved character (Old Ana) uses the old format and no longer opens. Download it, copy it into the new template, then import it.",
    );
    await userEvent.click(within(notice).getByRole("button", { name: "Download Old Ana" }));
    expect(spy).toHaveBeenCalledWith("old-ana.yaml", "sheet: kindredkeeper/1\nname: Old Ana\nclan: Brujah\n", "text/yaml");
    // Final review: removing is permanent, so it asks first (the text may be the player's only copy).
    await userEvent.click(within(notice).getByRole("button", { name: "Remove them" }));
    expect(notice).toHaveTextContent("This deletes them from this device and can't be undone.");
    expect(localStorage.getItem("kk.sheet.old-1")).not.toBeNull();
    await userEvent.click(within(notice).getByRole("button", { name: "Keep them" }));
    expect(localStorage.getItem("kk.sheet.old-1")).not.toBeNull();
    await userEvent.click(within(notice).getByRole("button", { name: "Remove them" }));
    await userEvent.click(within(notice).getByRole("button", { name: "Remove for good" }));
    expect(localStorage.getItem("kk.sheet.old-1")).toBeNull();
    expect(screen.queryByRole("region", { name: "Characters from before 1.04" })).toBeNull();
  });
});

describe("deleting another character (final review I1)", () => {
  it("removes it from the list", async () => {
    seedMarguerite();
    const main = await open("More");
    await userEvent.click(within(main).getByRole("button", { name: "New character" }));
    await userEvent.click(within(main).getByRole("button", { name: /^Marguerite Vale/ }));
    await userEvent.click(within(main).getByRole("button", { name: "Delete New character" }));
    await userEvent.click(within(within(main).getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(within(main).queryByRole("button", { name: "Delete New character" })).toBeNull();
  });
});

describe("Settings: dice symbols", () => {
  const sw = (main: HTMLElement) => within(main).getByRole("switch", { name: "Toggle Dice Symbols" });

  it("sits in a Settings card directly above Dark Pack", async () => {
    seedMarguerite();
    const main = await open("More");
    const settings = within(main).getByRole("region", { name: "Settings" });
    const darkPack = within(main).getByRole("region", { name: "Dark Pack" });
    expect(settings.nextElementSibling).toBe(darkPack);
    expect(within(settings).getByRole("switch", { name: "Toggle Dice Symbols" })).toBeInTheDocument();
  });

  it("starts off, turns on, remembers it on this device and changes its hint", async () => {
    seedMarguerite();
    const main = await open("More");
    const settings = within(main).getByRole("region", { name: "Settings" });
    expect(sw(main)).toHaveAttribute("aria-checked", "false");
    const before = settings.querySelector(".hint")!.textContent;
    await userEvent.click(sw(main));
    expect(sw(main)).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem("kk.diceSymbols")).toBe("on");
    expect(settings.querySelector(".hint")!.textContent).not.toBe(before);
  });

  it("reads a stored choice", async () => {
    seedMarguerite();
    localStorage.setItem("kk.diceSymbols", "on");
    const main = await open("More");
    expect(sw(main)).toHaveAttribute("aria-checked", "true");
  });

  it("still flips for the session when storage is blocked", async () => {
    seedMarguerite();
    const main = await open("More");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await userEvent.click(sw(main));
    expect(sw(main)).toHaveAttribute("aria-checked", "true");
  });
});
