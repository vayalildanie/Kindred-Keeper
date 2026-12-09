import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { NeonShell } from "@/components/neon/neon-shell";
import { seedMarguerite } from "./helpers";

beforeEach(() => {
  localStorage.clear();
  seedMarguerite();
});

describe("empty receipt dice guide (1.06)", () => {
  it("shows normal and Hunger dice value ranges when Dice Symbols is off", () => {
    render(<NeonShell />);
    const rail = screen.getByRole("complementary", { name: "Roll results" });
    expect(rail).toHaveTextContent("Normal dice");
    expect(rail).toHaveTextContent("1–5 fail");
    expect(rail).toHaveTextContent("6–9 success");
    expect(rail).toHaveTextContent("10 crit");
    expect(rail).toHaveTextContent("Hunger dice");
    expect(rail).toHaveTextContent("1 bestial");
    expect(rail).toHaveTextContent("2–5 fail");
    expect(rail).toHaveTextContent("10 messy");
  });

  it("switches labels and keeps symbol faces when Dice Symbols is turned on", async () => {
    render(<NeonShell />);
    const nav = within(screen.getByRole("navigation", { name: "Pages" }));
    await userEvent.click(nav.getByRole("button", { name: "More" }));
    await userEvent.click(within(screen.getByRole("main")).getByRole("switch", { name: /Dice Symbols/i }));

    const rail = screen.getByRole("complementary", { name: "Roll results" });
    expect(rail).toHaveTextContent("blank · fail");
    expect(rail).toHaveTextContent("bestial fail");
    expect(rail).toHaveTextContent("messy crit");
    expect(rail).not.toHaveTextContent("1–5 fail");
    expect(rail).not.toHaveTextContent("10 messy");
    const faces = [...rail.querySelectorAll(".dkey .t")].map((el) => el.getAttribute("data-face"));
    expect(faces).toEqual(["blank", "success", "crit", "bestial", "blank", "success", "messy"]);
  });

  it("hides the empty receipt dice guide once a receipt exists", async () => {
    render(<NeonShell />);
    const rail = screen.getByRole("complementary", { name: "Roll results" });
    expect(rail.querySelector(".dkey")).not.toBeNull();
    const box = screen.getByRole("textbox", { name: "Command line for rolls and commands" });
    await userEvent.type(box, "rouse{Enter}");
    expect(rail.querySelector(".dkey")).toBeNull();
  });
});
