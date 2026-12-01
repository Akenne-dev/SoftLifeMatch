import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/marketing/logo";
import { Providers } from "@/components/providers";
import { Spinner } from "@/components/ui/primitives";
import { AdminLogin } from "./admin-login";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

/** Kept outside app/admin so the dashboard's navigation and access check don't wrap it. */
export default function AdminLoginPage() {
  return (
    <Providers>
      <div className="flex min-h-dvh flex-col items-center px-5 py-8">
        <Link href="/" aria-label="SoftLifeMatch home">
          <Logo />
        </Link>
        <main className="flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <div className="theme-ivory rounded-[var(--radius-panel)] p-6 shadow-soft sm:p-8">
            <Suspense fallback={<div className="grid place-items-center py-10"><Spinner /></div>}>
              <AdminLogin />
            </Suspense>
          </div>
        </main>
      </div>
    </Providers>
  );
}
