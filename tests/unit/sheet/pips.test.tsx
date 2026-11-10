import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pips } from "@/components/sheet/pips";

describe("Pips", () => {
  it("names the group", () => {
    render(<Pips label="Strength" value={3} onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Strength 3 of 5" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  it("lowers by one when clicking the top pip", async () => {
    const onChange = vi.fn();
    render(<Pips label="Strength" value={3} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 3" }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it("raises to the clicked pip", async () => {
    const onChange = vi.fn();
    render(<Pips label="Strength" value={3} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 5" }));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it("respects max", () => {
    render(<Pips label="Blood Potency" value={1} max={10} onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Blood Potency 1 of 10" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(10);
  });

  it("does nothing when disabled", async () => {
    const onChange = vi.fn();
    render(<Pips label="Strength" value={3} disabled onChange={onChange} />);
    const btn = screen.getByRole("button", { name: "Set Strength to 4" });
    expect(btn).toBeDisabled();
    await userEvent.click(btn);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("moves focus with arrow keys", async () => {
    render(<Pips label="Strength" value={3} onChange={() => {}} />);
    screen.getByRole("button", { name: "Set Strength to 1" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Set Strength to 2" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("button", { name: "Set Strength to 5" })).toHaveFocus();
  });
});
