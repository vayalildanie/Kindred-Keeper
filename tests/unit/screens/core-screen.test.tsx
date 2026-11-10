import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CoreScreen } from "@/components/screens/core-screen";
import { blankCharacter, type DraftCharacter } from "@/lib/character/blank";
import { useCharacter } from "@/lib/character/use-character";

function Harness({ initial }: { initial?: DraftCharacter }) {
  const { character, ...actions } = useCharacter(initial);
  return <CoreScreen character={character} actions={actions} />;
}

describe("CoreScreen", () => {
  it("updates an attribute when a pip is clicked", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 3" }));
    expect(screen.getByRole("group", { name: "Strength 3 of 5" })).toBeInTheDocument();
  });

  it("filters skills", async () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Brawl 0 of 5" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter skills" }), "pers");
    expect(screen.getByRole("group", { name: "Persuasion 0 of 5" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Brawl 0 of 5" })).not.toBeInTheDocument();
  });

  it("shows specialty next to the skill name", () => {
    const c = blankCharacter();
    c.skills.Firearms = { value: 2, specialty: "Pistols" };
    render(<Harness initial={c} />);
    expect(screen.getByText("Pistols")).toBeInTheDocument();
  });

  it("disables everything when locked", () => {
    render(<Harness initial={{ ...blankCharacter(), locked: true }} />);
    expect(screen.getByRole("button", { name: "Set Strength to 3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Set Brawl to 1" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^Health box/ })[0]).toBeDisabled();
  });

  it("shows humanity as a number", () => {
    render(<Harness />);
    expect(screen.getByText("Humanity")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });
});
