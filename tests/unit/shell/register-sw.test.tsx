import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const captured: { onUpdate: ((apply: () => void) => void) | null } = { onUpdate: null };
vi.mock("@/lib/pwa/register-sw", () => ({
  registerServiceWorker: (onUpdate: (apply: () => void) => void) => {
    captured.onUpdate = onUpdate;
  },
}));

import { act } from "react";
import { RegisterSw } from "@/components/shell/register-sw";

beforeEach(() => {
  captured.onUpdate = null;
});

describe("RegisterSw", () => {
  it("shows nothing until an update is waiting", () => {
    render(<RegisterSw />);
    expect(captured.onUpdate).not.toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("announces the update in a status region with a Reload button", async () => {
    render(<RegisterSw />);
    act(() => captured.onUpdate?.(() => {}));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Update available");
    expect(screen.getByRole("button", { name: "Reload" })).toBeVisible();
  });

  it("Reload applies the update", async () => {
    const apply = vi.fn();
    render(<RegisterSw />);
    act(() => captured.onUpdate?.(apply));
    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(apply).toHaveBeenCalledTimes(1);
  });
});
