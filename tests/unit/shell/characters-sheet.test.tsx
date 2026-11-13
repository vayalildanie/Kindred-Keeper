import { readFileSync } from "node:fs";
import path from "node:path";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CharactersSheet } from "@/components/shell/characters-sheet";
import { useActiveCharacter } from "@/lib/character/use-active-character";
import { blankDocument } from "@/lib/progeny/document";
import { createCharacter, getActiveId, listCharacters, loadDocument, setActiveId } from "@/lib/storage/characters";
import { FIXTURES_DIR } from "../progeny/fixtures";

const fixture = (name: string, file: string) => readFileSync(path.join(FIXTURES_DIR, name, file), "utf8");
const jsonFile = (text: string, name = "character.json") => new File([text], name, { type: "application/json" });

/** `switchTo` replaces the real action, to simulate a character that cannot be opened. */
function Harness({ switchTo }: { switchTo?: (id: string) => boolean }) {
  const real = useActiveCharacter();
  const active = real && switchTo ? { ...real, actions: { ...real.actions, switchTo } } : real;
  const [open, setOpen] = useState(true);
  return (
    <>
      <output data-testid="active-name">{active?.doc.name}</output>
      <CharactersSheet open={open} onOpenChange={setOpen} active={active} />
    </>
  );
}

let ada: string;
let bea: string;

function seed() {
  ada = createCharacter({ ...blankDocument(), name: "Ada" });
  bea = createCharacter({ ...blankDocument(), name: "Bea" });
  setActiveId(ada);
}

function snapshotStorage() {
  return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
}

const dialog = () => screen.getByRole("dialog", { name: "Characters" });
const list = () => within(dialog()).getByRole("list", { name: "Characters" });

beforeEach(() => {
  localStorage.clear();
  seed();
});

const { createObjectURL, revokeObjectURL } = URL;

afterEach(() => {
  vi.restoreAllMocks();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
});

describe("CharactersSheet: list and switching", () => {
  it("lists the characters and marks the active one", () => {
    render(<Harness />);
    const items = within(list()).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(list()).getByRole("button", { name: "Ada" })).toHaveAttribute("aria-current", "true");
    expect(within(list()).getByRole("button", { name: "Bea" })).not.toHaveAttribute("aria-current");
  });

  it("switches the active character and closes", async () => {
    render(<Harness />);
    await userEvent.click(within(list()).getByRole("button", { name: "Bea" }));
    expect(screen.getByTestId("active-name")).toHaveTextContent("Bea");
    expect(getActiveId()).toBe(bea);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("marks unreadable characters, which cannot be selected but can be deleted (Review Focus 4)", async () => {
    const broken = createCharacter({ ...blankDocument(), name: "Broken" });
    localStorage.setItem(`kk.doc.${broken}`, "{not json");
    render(<Harness />);
    const item = within(list()).getAllByRole("listitem")[2];
    expect(item).toHaveTextContent("Broken");
    expect(item).toHaveTextContent("Unreadable");
    expect(within(item).queryByRole("button", { name: "Broken" })).not.toBeInTheDocument();
    await userEvent.click(within(item).getByRole("button", { name: "Delete Broken" }));
    const confirm = screen.getByRole("alertdialog", { name: "Delete Broken?" });
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(listCharacters().map((c) => c.name)).toEqual(["Ada", "Bea"]);
    expect(within(list()).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByTestId("active-name")).toHaveTextContent("Ada");
  });
});

describe("CharactersSheet: new and delete", () => {
  it("creates a new blank character, makes it active and stays open", async () => {
    render(<Harness />);
    await userEvent.click(within(dialog()).getByRole("button", { name: "New character" }));
    const all = listCharacters();
    expect(all).toHaveLength(3);
    expect(getActiveId()).toBe(all[2].id);
    expect(loadDocument(all[2].id)).toEqual(blankDocument());
    expect(screen.getByTestId("active-name")).toBeEmptyDOMElement();
    expect(within(list()).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list()).getByRole("button", { name: "Unnamed character" })).toHaveAttribute("aria-current", "true");
  });

  it("asks before deleting, naming the character; Cancel keeps it", async () => {
    render(<Harness />);
    await userEvent.click(within(list()).getByRole("button", { name: "Delete Bea" }));
    const confirm = screen.getByRole("alertdialog", { name: "Delete Bea?" });
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(listCharacters()).toHaveLength(2);
  });

  it("deleting the active character opens another one", async () => {
    render(<Harness />);
    await userEvent.click(within(list()).getByRole("button", { name: "Delete Ada" }));
    await userEvent.click(
      within(screen.getByRole("alertdialog", { name: "Delete Ada?" })).getByRole("button", { name: "Delete" }),
    );
    expect(listCharacters().map((c) => c.id)).toEqual([bea]);
    expect(getActiveId()).toBe(bea);
    expect(screen.getByTestId("active-name")).toHaveTextContent("Bea");
    expect(within(list()).getByRole("button", { name: "Bea" })).toHaveAttribute("aria-current", "true");
  });
});

describe("CharactersSheet: import", () => {
  it("imports a file as a new active character and lists its warnings", async () => {
    render(<Harness />);
    await userEvent.upload(within(dialog()).getByLabelText("Import file"), jsonFile(fixture("minimal", "input.json")));
    const warnings = await within(dialog()).findByRole("list", { name: "Import warnings" });
    expect(within(warnings).getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      JSON.parse(fixture("minimal", "warnings.json")) as string[],
    );
    const all = listCharacters();
    expect(all).toHaveLength(3);
    expect(getActiveId()).toBe(all[2].id);
    expect(dialog()).toBeInTheDocument();
    expect(within(dialog()).getByRole("status")).toHaveTextContent("Imported");
  });

  it("imports the complete example and shows its name", async () => {
    render(<Harness />);
    await userEvent.upload(
      within(dialog()).getByLabelText("Import file"),
      jsonFile(fixture("complete-example", "input.json")),
    );
    expect(await within(list()).findByRole("button", { name: "Morgan Vale" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByTestId("active-name")).toHaveTextContent("Morgan Vale");
    expect(within(dialog()).queryByRole("list", { name: "Import warnings" })).not.toBeInTheDocument();
  });

  it.each([
    ["an invalid character", fixture("err-rating-string", "input.json"), /skills\.occult/],
    ["an empty file", "", /File is empty/],
    ["a whitespace-only file", "  \n", /File is empty/],
    ["a non-JSON file", "not json", /File is not valid JSON/],
  ])("reports %s and leaves the active character and storage untouched (Review Focus 1)", async (_, text, msg) => {
    render(<Harness />);
    const before = snapshotStorage();
    await userEvent.upload(within(dialog()).getByLabelText("Import file"), jsonFile(text));
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(msg);
    expect(snapshotStorage()).toEqual(before);
    expect(localStorage.getItem("kk.characters")).toBe(before["kk.characters"]);
    expect(getActiveId()).toBe(ada);
    expect(screen.getByTestId("active-name")).toHaveTextContent("Ada");
  });

  it("shows the field path of an import error", async () => {
    render(<Harness />);
    await userEvent.upload(
      within(dialog()).getByLabelText("Import file"),
      jsonFile(fixture("err-rating-string", "input.json")),
    );
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(/^Could not import: skills\.occult/);
  });

  it("accepts only JSON files", () => {
    render(<Harness />);
    for (const label of ["Import file", "Restore backup"]) {
      const input = within(dialog()).getByLabelText(label);
      expect(input).toHaveAttribute("type", "file");
      expect(input).toHaveAttribute("accept", ".json,application/json");
    }
  });
});

describe("CharactersSheet: saved but not opened", () => {
  it.each([
    ["New character", "Could not create a character"],
    ["Import file", "Could not import"],
  ])("%s: reports that the character was saved but could not be opened", async (control, prefix) => {
    const switchTo = vi.fn(() => false);
    render(<Harness switchTo={switchTo} />);
    if (control === "New character") {
      await userEvent.click(within(dialog()).getByRole("button", { name: control }));
    } else {
      await userEvent.upload(within(dialog()).getByLabelText(control), jsonFile(fixture("minimal", "input.json")));
    }
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(`${prefix}: saved, but it could not be opened`);
    expect(within(dialog()).getByRole("status")).toBeEmptyDOMElement();
    const all = listCharacters();
    expect(all).toHaveLength(3);
    expect(switchTo).toHaveBeenCalledWith(all[2].id);
    expect(within(list()).getAllByRole("listitem")).toHaveLength(3);
    expect(getActiveId()).toBe(ada);
    expect(screen.getByTestId("active-name")).toHaveTextContent("Ada");
  });
});

describe("CharactersSheet: file size limit", () => {
  it.each([
    ["Import file", "Could not import"],
    ["Restore backup", "Could not restore"],
  ])("%s rejects a file over 5 MB and changes nothing", async (control, prefix) => {
    render(<Harness />);
    const before = snapshotStorage();
    const file = jsonFile(JSON.stringify(blankDocument()));
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 + 1 });
    const read = vi.spyOn(file, "text");
    await userEvent.upload(within(dialog()).getByLabelText(control), file);
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(
      `${prefix}: File is too large (over 5 MB)`,
    );
    expect(read).not.toHaveBeenCalled();
    expect(snapshotStorage()).toEqual(before);
    expect(getActiveId()).toBe(ada);
    expect(screen.getByTestId("active-name")).toHaveTextContent("Ada");
  });

  it("accepts a file of exactly 5 MB (the limit is inclusive)", async () => {
    render(<Harness />);
    const file = jsonFile(JSON.stringify({ ...blankDocument(), name: "Cleo" }));
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 });
    await userEvent.upload(within(dialog()).getByLabelText("Import file"), file);
    expect(await within(list()).findByRole("button", { name: "Cleo" })).toHaveAttribute("aria-current", "true");
  });
});

describe("CharactersSheet: downloads and backups", () => {
  function captureDownloads() {
    const blobs: Blob[] = [];
    const create = vi.fn((b: Blob) => {
      blobs.push(b);
      return `blob:kk/${blobs.length}`;
    });
    const revoke = vi.fn();
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const anchors: { download: string; href: string; attached: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      anchors.push({ download: this.download, href: this.href, attached: this.isConnected });
    });
    return { blobs, create, revoke, anchors };
  }

  it("downloads the active character as <slug>.progeny.json and revokes the URL", async () => {
    const d = captureDownloads();
    render(<Harness />);
    await userEvent.click(within(dialog()).getByRole("button", { name: "Download" }));
    expect(d.anchors).toEqual([{ download: "ada.progeny.json", href: "blob:kk/1", attached: true }]);
    expect(await d.blobs[0].text()).toBe(JSON.stringify(loadDocument(ada), null, 2) + "\n");
    await waitFor(() => expect(d.revoke).toHaveBeenCalledWith("blob:kk/1"));
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("backs up all characters and restores them from the file", async () => {
    const d = captureDownloads();
    render(<Harness />);
    await userEvent.click(within(dialog()).getByRole("button", { name: "Back up all" }));
    expect(d.anchors[0].download).toMatch(/^kindredkeeper-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await d.blobs[0].text();
    expect(JSON.parse(text)).toMatchObject({ app: "kindredkeeper", type: "backup", version: 1 });

    await userEvent.upload(within(dialog()).getByLabelText("Restore backup"), jsonFile(text, "backup.json"));
    expect(await within(dialog()).findByText("Restored 2 characters")).toBeInTheDocument();
    expect(listCharacters().map((c) => c.name)).toEqual(["Ada", "Bea", "Ada", "Bea"]);
    expect(within(list()).getAllByRole("listitem")).toHaveLength(4);
    expect(getActiveId()).toBe(ada);
  });

  it("restores nothing when a backup character fails, and says so", async () => {
    render(<Harness />);
    const before = snapshotStorage();
    const backup = {
      app: "kindredkeeper",
      type: "backup",
      version: 1,
      characters: [blankDocument(), JSON.parse(fixture("err-rating-string", "input.json")) as unknown],
    };
    await userEvent.upload(within(dialog()).getByLabelText("Restore backup"), jsonFile(JSON.stringify(backup)));
    const alert = await within(dialog()).findByRole("alert");
    expect(alert).toHaveTextContent("Character 2 (index 1)");
    expect(alert).toHaveTextContent("Nothing was restored.");
    expect(snapshotStorage()).toEqual(before);
  });

  it("rejects a file that is not a backup", async () => {
    render(<Harness />);
    await userEvent.upload(
      within(dialog()).getByLabelText("Restore backup"),
      jsonFile(fixture("complete-example", "input.json")),
    );
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent("Not a KindredKeeper backup file");
  });
});
