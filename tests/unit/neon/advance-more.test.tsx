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

beforeEach(() => {
  localStorage.clear();
  // Before 1.05 the app started unlocked; these tests were written for that. Locked tests say so.
  localStorage.setItem("kk.locked", "0");
});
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
  });

  it("the old card is gone", async () => {
    seedMarguerite();
    const main = await open("Advance");
    expect(main).not.toHaveTextContent("Coming later");
    expect(main).not.toHaveTextContent("Raise a stat");
    expect(main).toHaveTextContent("Turn on Spend experience, then raise traits on any tab. Experience earned is yours to change here.");
  });
});

describe("Advance: spending experience", () => {
  const nav = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
  const spendButton = () => within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" });
  /** From Advance with spending on: raise Strength 1 → 3 on Core, come back to Advance. */
  async function raiseStrengthTo3() {
    await nav("Core");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Set Strength to 3" }));
    await nav("Advance");
    return screen.getByRole("main");
  }

  it("the switch: unlocked it starts off and turns on", async () => {
    seedMarguerite();
    await open("Advance");
    expect(spendButton()).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(spendButton());
    expect(spendButton()).toHaveAttribute("aria-pressed", "true");
  });

  it("the switch: locked it is disabled and says to unlock", async () => {
    seedMarguerite();
    setLocked(true);
    const main = await open("Advance");
    expect(spendButton()).toBeDisabled();
    expect(main).toHaveTextContent("Unlock editing (More) to spend experience.");
  });

  it("the session list: empty, then a raise with its cost and the total", async () => {
    seedMarguerite();
    const main = await open("Advance");
    expect(within(main).queryByRole("region", { name: "This session" })).toBeNull();
    await userEvent.click(spendButton());
    expect(within(screen.getByRole("main")).getByRole("region", { name: "This session" })).toHaveTextContent("Nothing bought yet. Raise a trait on Core or Powers, or add an advantage on Story.");
    const after = await raiseStrengthTo3();
    const session = within(after).getByRole("region", { name: "This session" });
    expect(session).toHaveTextContent("Strength 1 → 3 · 25 XP");
    expect(session).toHaveTextContent("Total 25 XP");
  });

  it("the cost table lists all 11 rows, the ceremony with its note", async () => {
    seedMarguerite();
    const main = await open("Advance");
    const table = within(main).getByRole("region", { name: "Trait costs" });
    expect(within(table).getAllByRole("row").filter((r) => within(r).queryAllByRole("cell").length > 0)).toHaveLength(11);
    expect(table).toHaveTextContent("Oblivion ceremony");
    expect(table).toHaveTextContent("not in the core table; priced like rituals");
    expect(table).toHaveTextContent("new level × 10");
  });

  it("overspent: the raise still happens and Left says overspent", async () => {
    const key = seedMarguerite();
    await open("Advance");
    await userEvent.click(spendButton());
    const main = await raiseStrengthTo3();
    expect(loadText(key)).toContain("strength: 3");
    expect(loadText(key)).toContain("experience: { earned: 15, spent: 40 }");
    expect(within(main).getByRole("region", { name: "Left" })).toHaveTextContent("-25");
    expect(within(main).getByRole("region", { name: "Left" })).toHaveTextContent("overspent");
  });

  it("once locked, one undo takes back the whole session: the dot and its experience", async () => {
    const key = seedMarguerite();
    await open("Advance");
    await userEvent.click(spendButton());
    await raiseStrengthTo3();
    await nav("More");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    await userEvent.click(screen.getByRole("textbox", { name: "Command line for rolls and commands" }));
    await userEvent.paste("undo");
    await userEvent.keyboard("{Enter}");
    expect(loadText(key)).toContain("strength: 1");
    expect(loadText(key)).toContain("experience: { earned: 15, spent: 15 }");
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

  it("New character, even while unlocked, is a locked Thin-blood with no notes on any page (2.0)", async () => {
    setLocked(false);
    seedMarguerite();
    await userEvent.click(within(await open("More")).getByRole("button", { name: "New character" }));
    expect(screen.getByRole("banner")).toHaveTextContent(/New character.*Thin-blood/i);
    expect(screen.getByRole("button", { name: "Lock editing" })).toHaveAttribute("aria-pressed", "true");
    for (const page of ["Core", "Powers", "Story"]) {
      await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: page }));
      expect(screen.queryByRole("region", { name: "Notes on your file" }), page).toBeNull();
    }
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

  it("locked: the + button is off, but the xp command earns experience (1.05)", async () => {
    setLocked(true);
    const key = seedMarguerite();
    const main = await open("Advance");
    expect(within(main).getByRole("button", { name: "Raise experience earned" })).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "xp +3{Enter}");
    expect(loadText(key)).toContain("experience: { earned: 18, spent: 15 }");
  });

  it("export carries the receipts; the Include Receipts setting, on by default, leaves them out when off (1.05)", async () => {
    setLocked(true);
    const key = seedMarguerite();
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    const main = await open("More");
    expect(within(main).queryByRole("checkbox", { name: "Include roll history" })).toBeNull();
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "(6){Enter}");
    const setting = within(main).getByRole("switch", { name: "Include Receipts" });
    expect(setting).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    expect(spy).toHaveBeenLastCalledWith("marguerite-vale.yaml", loadText(key), "text/yaml");
    expect(loadText(key)).toMatch(/^receipts:/m);
    await userEvent.click(setting);
    expect(localStorage.getItem("kk.includeReceipts")).toBe("0");
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    expect(spy.mock.lastCall![1]).not.toMatch(/^receipts:/m);
  });

  it("an import locks the app (1.05)", async () => {
    seedMarguerite();
    const main = await open("More");
    expect(within(main).getByRole("button", { name: "Lock editing" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.upload(within(main).getByLabelText("Import .yaml"), yamlFile(MARGUERITE.replace("Marguerite Vale", "Other One").replace(/id: kk-\w+/, "id: kk-zzzzzz")));
    expect(await within(main).findByRole("status")).toHaveTextContent("Imported Other One");
    expect(within(main).getByRole("button", { name: "Lock editing" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("kk.locked")).toBe("1");
  });

  it("while spending, Import, Export and Delete are off, and say why (1.05)", async () => {
    seedMarguerite();
    await open("Advance");
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" }));
    await userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name: "More" }));
    const main = screen.getByRole("main");
    expect(within(main).getByLabelText("Import .yaml")).toBeDisabled();
    expect(within(main).getByRole("button", { name: "Export .yaml" })).toBeDisabled();
    expect(within(main).getByRole("button", { name: "Delete Marguerite Vale" })).toBeDisabled();
    expect(main).toHaveTextContent("Finish spending experience first.");
  });

  it("export and re-import keep the receipts, and undo works on the imported character (1.05)", async () => {
    setLocked(true);
    const key = seedMarguerite();
    const spy = vi.spyOn(download, "downloadText").mockImplementation(() => {});
    const main = await open("More");
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "dmg 1{Enter}");
    await userEvent.click(within(main).getByRole("button", { name: "Export .yaml" }));
    const exported = spy.mock.lastCall![1];
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "undo{Enter}");
    const healed = loadText(key);
    await userEvent.upload(within(main).getByLabelText("Import .yaml"), yamlFile(exported));
    expect(await within(main).findByRole("status")).toHaveTextContent("Replaced Marguerite Vale");
    expect(loadText(key)).toBe(exported);
    await userEvent.type(screen.getByRole("textbox", { name: "Command line for rolls and commands" }), "undo{Enter}");
    expect(loadText(key)).toBe(healed);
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
    expect(main).toHaveTextContent("Kindred-Keeper version 1.14");
    expect(within(main).getByText("Kindred-Keeper 1.14 · opens character files marked `sheet: 1.14`")).toBeInTheDocument();
    expect(main).toHaveTextContent("Re-importing a file with the same id replaces that character, and opens it locked.");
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

describe("no JSON: data from the pre-YAML app is ignored", () => {
  it("shows no notice and offers no JSON download for old JSON keys", () => {
    seedMarguerite();
    localStorage.setItem("kk.doc.x", '{"name":"Old Ana"}');
    localStorage.setItem("kk.characters", JSON.stringify([{ id: "x", name: "Old Ana" }]));
    render(<NeonShell />);
    expect(screen.queryByRole("region", { name: "Characters from the old format" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download old data" })).toBeNull();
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
    const notice = screen.getByRole("region", { name: "Characters from before 1.05" });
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
    expect(screen.queryByRole("region", { name: "Characters from before 1.05" })).toBeNull();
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
