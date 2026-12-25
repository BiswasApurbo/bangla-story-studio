import type { Metadata, Viewport } from "next";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "@fontsource-variable/baloo-da-2/wght.css";
import "@fontsource-variable/noto-sans-bengali/wght.css";
import "@fontsource/tiro-bangla/400.css";
import "./globals.css";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "Bangla Story Studio", template: "%s · Bangla Story Studio" },
  description:
    "A production pipeline for animated Bangla story channels: beat sheets, shot lists, thumbnails, upload queue and cross-posting in one place.",
};

export const viewport: Viewport = { themeColor: "#100f14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
