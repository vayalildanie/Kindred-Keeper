import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HungerDrops } from "@/components/sheet/hunger-drops";

describe("HungerDrops", () => {
  it("renders five drops in a named group", () => {
    render(<HungerDrops value={2} onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Hunger 2 of 5" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  it("lowers when clicking the top drop", async () => {
    const onChange = vi.fn();
    render(<HungerDrops value={2} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Set Hunger to 2" }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it("does nothing when disabled", async () => {
    const onChange = vi.fn();
    render(<HungerDrops value={2} disabled onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Set Hunger to 4" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
