import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabSections } from "./lab-sections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function LabPage() {
  if (process.env.KK_LAB !== "1") notFound();
  return (
    <main className="mx-auto w-full max-w-md space-y-8 p-4">
      <h1 className="font-heading text-3xl font-semibold">Component lab</h1>
      <LabSections />
    </main>
  );
}
