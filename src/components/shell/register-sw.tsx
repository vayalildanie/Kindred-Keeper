"use client";

import { useEffect, useState } from "react";
import { registerServiceWorker } from "@/lib/pwa/register-sw";

/**
 * Registers the service worker once after hydration and, when a newer version is waiting,
 * shows an "Update available" prompt. Nothing is rendered otherwise, so the page keeps exactly
 * one status region (the save status).
 */
export function RegisterSw() {
  const [apply, setApply] = useState<(() => void) | null>(null);

  useEffect(() => {
    registerServiceWorker((fn) => setApply(() => fn));
  }, []);

  if (!apply) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex items-center justify-between gap-3 rounded-lg border border-border bg-raised px-4 py-2 text-sm text-foreground shadow-lg md:inset-x-auto md:right-4 md:bottom-4 md:w-80"
    >
      <span>Update available</span>
      <button
        type="button"
        onClick={apply}
        className="min-h-11 min-w-11 rounded-md bg-clan px-4 font-medium text-clan-fg outline-none focus-visible:ring-2 focus-visible:ring-[var(--clan)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Reload
      </button>
    </div>
  );
}
