import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CoreScreen } from "@/components/screens/core-screen";
import { useActiveCharacter } from "@/lib/character/use-active-character";
import { blankDocument } from "@/lib/progeny/document";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";
import { createCharacter, setActiveId, setLocked } from "@/lib/storage/characters";

function Harness() {
  const active = useActiveCharacter();
  if (!active) return null;
  return <CoreScreen doc={active.doc} locked={active.locked} actions={active.actions} />;
}

function seed(doc: ProgenyDocument) {
  setActiveId(createCharacter(doc));
}

beforeEach(() => localStorage.clear());

describe("CoreScreen", () => {
  it("updates an attribute when a pip is clicked", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Set Strength to 3" }));
    expect(screen.getByRole("group", { name: "Strength 3 of 5" })).toBeInTheDocument();
  });

  it("reads values by id and labels via labelFor (R-D14)", () => {
    const doc = blankDocument();
    seed({
      ...doc,
      attributes: { ...doc.attributes, wits: 4 },
      skills: { ...doc.skills, "animal ken": 2 },
      text: { "skills.animal ken": "Beasts" },
    });
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Wits 4 of 5" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Beasts 2 of 5" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Physical", level: 3 })).toHaveLength(2);
  });

  it("filters skills by label", async () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Brawl 0 of 5" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter skills" }), "animal");
    expect(screen.getByRole("group", { name: "Animal Ken 0 of 5" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Brawl 0 of 5" })).not.toBeInTheDocument();
  });

  it("shows specialties next to the skill name", () => {
    seed({
      ...blankDocument(),
      skillSpecialties: [
        { skill: "firearms", name: "Pistols" },
        { skill: "firearms", name: "Sniping" },
      ],
    });
    render(<Harness />);
    expect(screen.getByText("Pistols, Sniping")).toBeInTheDocument();
  });

  it("disables everything when locked", () => {
    setLocked(true);
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Set Strength to 3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Set Brawl to 1" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^Health box/ })[0]).toBeDisabled();
  });

  it("shows hunger from ephemeral.hunger and humanity as a number", () => {
    seed({ ...blankDocument(), humanity: 6, ephemeral: { ...blankDocument().ephemeral, hunger: 3 } });
    render(<Harness />);
    expect(screen.getByText("Humanity")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^Hunger 3/ })).toBeInTheDocument();
  });
});
