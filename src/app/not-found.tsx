import { Compass } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/marketing/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <div className="flex justify-center">
          <Logo />
        </div>
        <Compass className="mx-auto mt-10 size-12 text-coral-deep" aria-hidden />
        <h1 className="mt-4 font-display text-3xl font-extrabold text-ink">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-ink-muted">The link may be old, or the page may have moved.</p>
        <Button asChild className="mt-6">
          <Link href="/">Back home</Link>
        </Button>
      </div>
    </main>
  );
}
