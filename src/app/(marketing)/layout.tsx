import { Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-full bg-panel px-4 py-2 text-cream focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      {/* Announcement bar */}
      <div className="bg-panel px-4 py-2.5 text-center text-sm text-cream">
        <Sparkles className="mr-1.5 inline size-4 text-lavender" aria-hidden />
        SoftLifeMatch is in beta. Made for Nigeria, open to everyone 18+.{" "}
        <Link href="/signup" className="font-semibold text-coral underline-offset-4 hover:underline">
          Join early and help shape it →
        </Link>
      </div>
      {/* Navigation */}
      <MarketingNav />
      <main id="main" className="flex-1">
        {children}
      </main>
      {/* Footer */}
      <MarketingFooter />
    </div>
  );
}
