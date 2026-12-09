import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText } from "@/lib/storage/sheets";
import { readSheet } from "@/lib/sheet/read";
import { seedMarguerite } from "./helpers";

// Marguerite: Health 5 with 1 superficial, Hunger 2.
let key = "";
beforeEach(() => {
  localStorage.clear();
  key = seedMarguerite();
});

const input = () => screen.getByRole("textbox", { name: "Command line for rolls and commands" });
const type = async (s: string) => userEvent.type(input(), `${s}{Enter}`);
const panel = () => screen.getByRole("complementary", { name: "Roll results" });
/** Every receipt in the side panel, newest first: the open one and the one-line ones. */
const receipts = () => [...panel().querySelectorAll(".rlist > *")];
/** The typed command of each receipt, newest first. */
const inputs = () =>
  receipts().map((r) => (r.matches("article.rc") ? r.querySelector(".rc-in")?.textContent?.replace(/^›\s*/, "") : r.querySelector(".mi")?.textContent));
const kinds = () => receipts().map((r) => (r.matches("article.rc") ? "open" : (r.querySelector(".mr")?.textContent ?? "")));
const health = () => {
  const r = readSheet(loadText(key)!);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet.tracking.health;
};

describe("chaining commands with ; (like a terminal)", () => {
  it("runs each part in order, each starting from what the part before left", async () => {
    render(<NeonShell />);
    await type("dmg 1; dmg 1");
    expect(health().superficial).toBe(3);
    expect(receipts()).toHaveLength(2);
  });

  it("gives each part its own receipt; the last one is open", async () => {
    render(<NeonShell />);
    await type("(3); rouse; (4)");
    expect(receipts()).toHaveLength(3);
    expect(receipts()[0].matches("article.rc")).toBe(true);
    expect(panel().querySelector("article.rc .rc-in")).toHaveTextContent("(4)");
    expect(panel().querySelectorAll("article.rc")).toHaveLength(1);
  });

  it("a failing part gets an error receipt and the rest still run", async () => {
    render(<NeonShell />);
    await type("dmg 1; nonsense; dmg 1");
    expect(receipts()).toHaveLength(3);
    expect(kinds()[1]).toBe("Error");
    expect(health().superficial).toBe(3);
  });

  it("undo afterwards takes back only the last part", async () => {
    render(<NeonShell />);
    await type("dmg 1; dmg 1");
    await type("undo");
    expect(health().superficial).toBe(2);
  });

  it("undo inside a line takes back the part before it", async () => {
    render(<NeonShell />);
    await type("dmg 1; dmg 1; undo");
    expect(health().superficial).toBe(2);
  });

  it("reroll inside a line re-rolls the roll before it", async () => {
    render(<NeonShell />);
    await type("(3); rr");
    const open = panel().querySelector("article.rc")!;
    expect(open.querySelector(".rc-in")).toHaveTextContent("(3)");
    expect(open).toHaveTextContent(/Reroll/);
    expect(receipts()).toHaveLength(1);
  });

  it("skips empty parts", async () => {
    render(<NeonShell />);
    await type("(3);; (4);");
    expect(inputs()).toEqual(["(4)", "(3)"]);
  });

  it("Up recalls the whole line once", async () => {
    render(<NeonShell />);
    await type("(3); (4)");
    await userEvent.type(input(), "{ArrowUp}");
    expect(input()).toHaveValue("(3); (4)");
    await userEvent.type(input(), "{ArrowUp}");
    expect(input()).toHaveValue("(3); (4)");
  });

  it("a single command with no ; works as before", async () => {
    render(<NeonShell />);
    await type("dmg 1");
    expect(health().superficial).toBe(2);
    expect(receipts()).toHaveLength(1);
  });
});
