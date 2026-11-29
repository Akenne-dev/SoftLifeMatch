import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Spinner } from "@/components/ui/primitives";
import { AppShell } from "@/components/app/shell";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: { default: "Home", template: "%s · SoftLifeMatch" }, robots: { index: false } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      {/* The shell reads the URL (pathname/params), which is request-time data: it streams in behind this boundary. */}
      <Suspense fallback={<div className="grid min-h-dvh place-items-center"><Spinner /></div>}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </Providers>
  );
}
