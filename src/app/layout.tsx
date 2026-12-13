import type { Metadata, Viewport } from "next";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { CookieNotice } from "@/components/cookie-notice";
import { themeScript } from "@/lib/theme";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["500", "600", "700", "800"], display: "swap" });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], display: "swap" });

const appUrl = process.env.APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "SoftLifeMatch — Meet people. Catch vibes. Find your person.",
    template: "%s · SoftLifeMatch",
  },
  description:
    "SoftLifeMatch is a social app for friendship, activity partners, casual dating, slow dating and serious relationships. Your people. Your pace. Your story.",
  applicationName: "SoftLifeMatch",
  openGraph: {
    title: "SoftLifeMatch — Your people. Your pace. Your story.",
    description: "Find new friends, adventure partners, a little chemistry or something real, with people who match your energy.",
    type: "website",
    siteName: "SoftLifeMatch",
  },
  appleWebApp: { capable: true, title: "SoftLifeMatch", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F8EBDD",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-mode="COMBINED" className={`${jakarta.variable} ${dmSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Sets the light or dark theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
