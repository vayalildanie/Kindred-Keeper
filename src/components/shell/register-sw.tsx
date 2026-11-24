"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/pwa/register-sw";

/** Registers the service worker once after hydration. Renders nothing. */
export function RegisterSw() {
  useEffect(() => {
    registerServiceWorker(() => {});
  }, []);
  return null;
}
