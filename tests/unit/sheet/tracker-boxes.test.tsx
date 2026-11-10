import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrackerBoxes } from "@/components/sheet/tracker-boxes";

describe("TrackerBoxes", () => {
  it("labels each box with its state", () => {
    render(<TrackerBoxes label="Health" boxes={["", "superficial", "aggravated"]} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Health box 1: empty" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Health box 2: superficial" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Health box 3: aggravated" })).toBeInTheDocument();
  });

  it("cycles the clicked box", async () => {
    const onChange = vi.fn();
    render(<TrackerBoxes label="Health" boxes={["", "", ""]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Health box 2: empty" }));
    expect(onChange).toHaveBeenCalledWith(["", "superficial", ""]);
  });

  it("does nothing when disabled", async () => {
    const onChange = vi.fn();
    render(<TrackerBoxes label="Health" boxes={["", ""]} disabled onChange={onChange} />);
    const btn = screen.getByRole("button", { name: "Health box 1: empty" });
    expect(btn).toBeDisabled();
    await userEvent.click(btn);
    expect(onChange).not.toHaveBeenCalled();
  });
});
