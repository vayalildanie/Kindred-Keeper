import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { blankSheetText } from "@/lib/sheet/blank";
import { rebuildDisciplines } from "@/lib/sheet/disciplines-section";
import { getLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

/** A Ventrue with Dominate 2: Mesmerize (fine), or Dementation (needs Obfuscate 2). */
function start(power: "Mesmerize" | "Dementation") {
  seedMarguerite(rebuildDisciplines(blankSheetText("Ana", "Ventrue"), { dominate: { dots: 2, lists: { powers: [{ name: power, level: 2 }] } } }));
  render(<NeonShell />);
}

const nav = () => within(screen.getByRole("navigation", { name: "Pages" }));
const lockLine = () => screen.getByRole("button", { name: "Lock" });
const reminder = () => screen.queryByRole("dialog", { name: "Some powers are missing what they need" });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("kk.locked", "0");
});

describe("the Lock reminder (1.05 part B)", () => {
  it("Lock with nothing missing locks at once", async () => {
    start("Mesmerize");
    await userEvent.click(lockLine());
    expect(reminder()).toBeNull();
    expect(getLocked()).toBe(true);
  });

  it("Lock with Dementation and no Obfuscate shows the reminder; Keep editing stays unlocked", async () => {
    start("Dementation");
    await userEvent.click(lockLine());
    expect(reminder()).toHaveTextContent("Dementation (Dominate 2) needs Obfuscate 2");
    await userEvent.click(within(reminder()!).getByRole("button", { name: "Keep editing" }));
    expect(reminder()).toBeNull();
    expect(getLocked()).toBe(false);
  });

  it("Lock anyway locks", async () => {
    start("Dementation");
    await userEvent.click(lockLine());
    await userEvent.click(within(reminder()!).getByRole("button", { name: "Lock anyway" }));
    expect(getLocked()).toBe(true);
  });

  it("turning Spend experience off shows the same reminder", async () => {
    start("Dementation");
    await userEvent.click(nav().getByRole("button", { name: "Advance" }));
    const spend = within(screen.getByRole("main")).getByRole("button", { name: "Spend experience" });
    await userEvent.click(spend);
    await userEvent.click(spend);
    expect(reminder()).toHaveTextContent("Dementation (Dominate 2) needs Obfuscate 2");
    await userEvent.click(within(reminder()!).getByRole("button", { name: "Lock anyway" }));
    expect(spend).toHaveAttribute("aria-pressed", "false");
  });

  it("Lock editing on More is guarded too", async () => {
    start("Dementation");
    await userEvent.click(nav().getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("button", { name: "Lock editing" }));
    expect(reminder()).not.toBeNull();
    expect(getLocked()).toBe(false);
  });
});
