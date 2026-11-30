import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "@/lib/pwa/register-sw";

type Listener = () => void;

function fakeWorker(state: string) {
  const listeners: Record<string, Listener[]> = {};
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    fire(type: string) {
      for (const fn of listeners[type] ?? []) fn();
    },
  };
}

function fakeRegistration(opts: { waiting?: ReturnType<typeof fakeWorker> | null } = {}) {
  const listeners: Record<string, Listener[]> = {};
  return {
    waiting: opts.waiting ?? null,
    installing: null as ReturnType<typeof fakeWorker> | null,
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    fire(type: string) {
      for (const fn of listeners[type] ?? []) fn();
    },
  };
}

function installServiceWorker(registration: ReturnType<typeof fakeRegistration>, hasController: boolean) {
  const listeners: Record<string, Listener[]> = {};
  const container = {
    controller: hasController ? {} : null,
    register: vi.fn().mockResolvedValue(registration),
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    fire(type: string) {
      for (const fn of listeners[type] ?? []) fn();
    },
  };
  Object.defineProperty(navigator, "serviceWorker", { value: container, configurable: true });
  return container;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
});

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(navigator, "serviceWorker");
  Reflect.deleteProperty(window, "__kkTestUpdate");
});

describe("registerServiceWorker", () => {
  it("does nothing outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const container = installServiceWorker(fakeRegistration(), true);
    registerServiceWorker(() => {});
    await flush();
    expect(container.register).not.toHaveBeenCalled();
  });

  it("registers /sw.js at scope / without HTTP caching of the worker", async () => {
    const container = installServiceWorker(fakeRegistration(), false);
    registerServiceWorker(() => {});
    await flush();
    expect(container.register).toHaveBeenCalledWith("/sw.js", { scope: "/", updateViaCache: "none" });
  });

  it("registers under the GitHub Pages sub-path when the site is built for it", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
    const container = installServiceWorker(fakeRegistration(), false);
    registerServiceWorker(() => {});
    await flush();
    expect(container.register).toHaveBeenCalledWith("/Kindred-Keeper/sw.js", {
      scope: "/Kindred-Keeper/",
      updateViaCache: "none",
    });
  });

  it("offers an update when a newer worker is already waiting", async () => {
    const reg = fakeRegistration({ waiting: fakeWorker("installed") });
    installServiceWorker(reg, true);
    const onUpdate = vi.fn();
    registerServiceWorker(onUpdate);
    await flush();
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it("does not offer an update on the very first install (no controller yet)", async () => {
    const reg = fakeRegistration({ waiting: fakeWorker("installed") });
    installServiceWorker(reg, false);
    const onUpdate = vi.fn();
    registerServiceWorker(onUpdate);
    await flush();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("offers an update when a new worker finishes installing", async () => {
    const reg = fakeRegistration();
    installServiceWorker(reg, true);
    const onUpdate = vi.fn();
    registerServiceWorker(onUpdate);
    await flush();
    expect(onUpdate).not.toHaveBeenCalled();

    const installing = fakeWorker("installing");
    reg.installing = installing;
    reg.fire("updatefound");
    installing.state = "installed";
    reg.waiting = installing;
    installing.fire("statechange");
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it("apply tells the waiting worker to take over, then reloads once when it does", async () => {
    const waiting = fakeWorker("installed");
    const reg = fakeRegistration({ waiting });
    const container = installServiceWorker(reg, true);
    const reload = vi.fn();
    let apply: () => void = () => {};
    registerServiceWorker((fn) => (apply = fn), reload);
    await flush();

    apply();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(reload).not.toHaveBeenCalled();

    container.fire("controllerchange");
    container.fire("controllerchange");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload on a controller change the user did not ask for", async () => {
    const reg = fakeRegistration();
    const container = installServiceWorker(reg, true);
    const reload = vi.fn();
    registerServiceWorker(() => {}, reload);
    await flush();
    container.fire("controllerchange");
    expect(reload).not.toHaveBeenCalled();
  });

  it("exposes window.__kkTestUpdate only in test builds", async () => {
    installServiceWorker(fakeRegistration(), true);
    registerServiceWorker(() => {});
    await flush();
    expect(window.__kkTestUpdate).toBeUndefined();

    vi.stubEnv("NEXT_PUBLIC_KK_TEST", "1");
    const onUpdate = vi.fn();
    const reload = vi.fn();
    registerServiceWorker(onUpdate, reload);
    await flush();
    expect(typeof window.__kkTestUpdate).toBe("function");
    window.__kkTestUpdate?.();
    expect(onUpdate).toHaveBeenCalledTimes(1);
    onUpdate.mock.calls[0][0]();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
