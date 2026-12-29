import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { loadText } from "@/lib/storage/sheets";
import { openSheet } from "../../support/samples";
import { MARGUERITE, seedMarguerite } from "./helpers";

const page = () => screen.getByRole("main");
const go = (name: string) => userEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name }));
const press = (name: string) => userEvent.click(within(page()).getByRole("button", { name }));

it("the file, the open receipt, the header and Advance all show the same total after every purchase", { timeout: 30_000 }, async () => {
  localStorage.clear();
  localStorage.setItem("kk.locked", "0");
  // 40 earned and 15 spent; Strength 1, Stealth 2 with no specialty.
  const key = seedMarguerite(MARGUERITE.replace("experience: { earned: 15, spent: 15 }", "experience: { earned: 40, spent: 15 }"));
  render(<NeonShell />);
  await go("Advance");
  await press("Spend experience");

  const total = async (spent: number, header: string) => {
    const sheet = openSheet(loadText(key)!);
    expect(sheet.tracking.experience).toEqual({ earned: 40, spent });
    const receipt = sheet.receipts.at(-1)!;
    expect(receipt).toMatchObject({ kind: "spend", open: true });
    expect(receipt.changes!["experience.spent"]).toEqual([15, spent]);
    expect(screen.getByRole("banner")).toHaveTextContent(`Spending XP · ${header}`);
    await go("Advance");
    expect(within(page()).getByRole("region", { name: "Left" }).querySelector(".big")!.textContent).toBe(String(40 - spent));
    await go("Core");
  };

  await go("Core");
  await press("Set Strength to 3"); // 2 × 5 + 3 × 5
  await total(40, "0 left");

  const stealth = within(page()).getAllByRole("button", { name: /^Stealth/ }).find((b) => b.classList.contains("tn"))!;
  await userEvent.dblClick(stealth);
  await userEvent.type(within(screen.getByRole("dialog")).getByRole("textbox", { name: "Your own specialty" }), "Rooftops{Enter}");
  await userEvent.keyboard("{Escape}");
  await total(43, "3 over");

  await press("Set Strength to 2"); // 15 back
  await total(28, "12 left");
});
