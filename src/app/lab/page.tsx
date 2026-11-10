import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabSections } from "./lab-sections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The lab ships only in dev (`npm run dev`) and in test builds (`KK_LAB=1`). */
function labEnabled(): boolean {
  return process.env.KK_LAB === "1" || process.env.NODE_ENV === "development";
}

export default function LabPage() {
  if (!labEnabled()) notFound();
  return (
    <main className="mx-auto w-full max-w-md space-y-8 p-4">
      <h1 className="font-heading text-3xl font-semibold">Component lab</h1>
      <LabSections />
    </main>
  );
}
