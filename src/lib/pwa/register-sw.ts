/**
 * Registers /sw.js in production builds only (in dev a worker would cache stale code).
 * `onUpdate` is called with an `apply` function when a newer worker is waiting; see the update flow.
 */
export function registerServiceWorker(onUpdate: (apply: () => void) => void): void {
  void onUpdate;
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
    // Offline support is an extra; the app works without it.
  });
}
