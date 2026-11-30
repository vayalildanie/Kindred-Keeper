import { withBase } from "@/lib/base-path";

declare global {
  interface Window {
    /** Present only in test builds (NEXT_PUBLIC_KK_TEST=1): pretends a newer worker is waiting. */
    __kkTestUpdate?: () => void;
  }
}

const reloadPage = () => window.location.reload();

/**
 * Registers /sw.js in production builds only (in dev a worker would cache stale code).
 * `onUpdate` receives an `apply` function when a newer worker is waiting (never on the very first
 * install). Calling `apply` tells that worker to take over, and the page reloads once it has.
 */
export function registerServiceWorker(
  onUpdate: (apply: () => void) => void,
  reload: () => void = reloadPage,
): void {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator))
    return;
  const container = navigator.serviceWorker;

  if (process.env.NEXT_PUBLIC_KK_TEST === "1")
    window.__kkTestUpdate = () => onUpdate(reload);

  let applying = false;
  container.addEventListener("controllerchange", () => {
    if (!applying) return; // another tab updated; do not yank this one away
    applying = false;
    reload();
  });

  const offer = (worker: ServiceWorker) =>
    onUpdate(() => {
      applying = true;
      worker.postMessage({ type: "SKIP_WAITING" });
    });

  void container
    .register(withBase("/sw.js"), {
      scope: withBase("/"),
      updateViaCache: "none",
    })
    .then((registration) => {
      if (registration.waiting && container.controller)
        offer(registration.waiting);
      registration.addEventListener("updatefound", () => {
        const next = registration.installing;
        if (!next) return;
        next.addEventListener("statechange", () => {
          if (next.state === "installed" && container.controller) offer(next);
        });
      });
    })
    .catch(() => {
      // Offline support is an extra; the app works without it.
    });
}
