import type { Metadata, Viewport } from "next";
import { RegisterSw } from "@/components/shell/register-sw";
import { withBase } from "@/lib/base-path";
import "./globals.css";
import "./neon.css";

export const metadata: Metadata = {
  title: "KindredKeeper",
  description: "Vampire: The Masquerade 5th Edition character sheet — offline, installable.",
  icons: { apple: [{ url: withBase("/icons/apple-touch-icon-180.png"), sizes: "180x180", type: "image/png" }] },
  appleWebApp: { capable: true, title: "KindredKeeper", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#07080a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="dark h-full antialiased"
    >
      <body>
        {children}
        <RegisterSw />
      </body>
    </html>
  );
}
