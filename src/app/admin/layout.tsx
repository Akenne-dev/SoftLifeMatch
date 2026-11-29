import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Spinner } from "@/components/ui/primitives";
import { AdminShell } from "@/components/admin/admin-shell";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: { default: "Trust & safety", template: "%s · Admin · SoftLifeMatch" }, robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <Suspense fallback={<div className="grid min-h-dvh place-items-center"><Spinner /></div>}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </Providers>
  );
}
