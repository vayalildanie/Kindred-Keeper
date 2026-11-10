import { afterEach, describe, expect, it, vi } from "vitest";

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/app/lab/lab-sections", () => ({ LabSections: () => null }));

const { default: LabPage } = await import("@/app/lab/page");

afterEach(() => {
  vi.unstubAllEnvs();
  notFound.mockClear();
});

describe("/lab gate", () => {
  it("is not found in production without KK_LAB", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("KK_LAB", "");
    expect(() => LabPage()).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledOnce();
  });

  it("renders when KK_LAB=1", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("KK_LAB", "1");
    expect(LabPage()).toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("renders under npm run dev", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("KK_LAB", "");
    expect(LabPage()).toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });
});
