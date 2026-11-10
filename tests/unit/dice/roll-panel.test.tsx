import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RollPanel } from "@/components/dice/roll-panel";

function seq(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("RollPanel", () => {
  it("rolls, shows the result and allows one Willpower reroll", async () => {
    const user = userEvent.setup();
    render(<RollPanel initialPool={8} hunger={2} rng={seq(10, 10, 7, 3, 5, 2, 6, 1)} />);
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole("button", { name: "Raise difficulty" }));
    await user.click(screen.getByRole("button", { name: "Roll 8 dice" }));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("6");
    expect(status).toHaveTextContent("Critical Win");
    const reroll = screen.getByRole("button", { name: "Reroll · 1 Willpower" });
    expect(reroll).toBeEnabled();
    await user.click(reroll);
    expect(screen.getByRole("button", { name: "Reroll · 1 Willpower" })).toBeDisabled();
  });

  it("caps the pool between 1 and 15", async () => {
    const user = userEvent.setup();
    render(<RollPanel initialPool={15} hunger={0} />);
    expect(screen.getByRole("button", { name: "More dice" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Roll 15 dice" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Fewer dice" }));
    expect(screen.getByRole("button", { name: "Roll 14 dice" })).toBeInTheDocument();
  });
});
