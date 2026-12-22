import type { Metadata, Viewport } from "next";
import { RegisterSw } from "@/components/shell/register-sw";
import { withBase } from "@/lib/base-path";
import "./globals.css";
import "./neon.css";

export const metadata: Metadata = {
  title: "KindredKeeper",
  description: "Vampire: The Masquerade 5th Edition character sheet — offline, installable.",
  icons: {
    // Next.js links src/app/favicon.ico by itself only at the root address, so GitHub Pages needs it spelled out.
    icon: [{ url: withBase("/favicon.ico"), sizes: "16x16 32x32 48x48", type: "image/x-icon" }],
    apple: [{ url: withBase("/icons/apple-touch-icon-180.png"), sizes: "180x180", type: "image/png" }],
  },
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
      className="h-full antialiased"
    >
      <body>
        {children}
        <RegisterSw />
      </body>
    </html>
  );
}
