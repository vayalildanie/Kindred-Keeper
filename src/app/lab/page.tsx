import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function LabPage() {
  if (process.env.KK_LAB !== "1") notFound();
  return (
    <main>
      <h1>Component lab</h1>
    </main>
  );
}
