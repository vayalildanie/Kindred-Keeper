import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DisciplineSymbol } from "@/components/neon/discipline-symbol";

describe("DisciplineSymbol", () => {
  it("lit and unlit carry their state and the symbol URL", () => {
    const { container } = render(
      <>
        <DisciplineSymbol disc="presence" lit />
        <DisciplineSymbol disc="animalism" lit={false} />
      </>,
    );
    const [a, b] = container.querySelectorAll(".dsg");
    expect(a).toHaveAttribute("data-lit", "true");
    expect((a.firstChild as HTMLElement).style.getPropertyValue("--disc")).toBe('url("/discipline-art/presence.svg")');
    expect(b).toHaveAttribute("data-lit", "false");
    expect(a).toHaveAttribute("aria-hidden", "true");
  });

  it("a Storyteller-made Discipline gets the plain diamond", () => {
    const { container } = render(<DisciplineSymbol disc="bloodlust" lit />);
    expect(container.querySelector(".dsg")).toHaveClass("plain");
  });
});
