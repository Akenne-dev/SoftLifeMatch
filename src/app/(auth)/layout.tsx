import { Heart, ShieldCheck, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/marketing/logo";
import { Providers } from "@/components/providers";
import { ProfileArt } from "@/components/ui/profile-art";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
        <div className="flex flex-col px-5 py-6 sm:px-10">
          <Link href="/" aria-label="SoftLifeMatch home" className="w-fit">
            <Logo />
          </Link>
          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
          <p className="text-center text-xs text-ink-muted">
            <Link href="/privacy" className="underline-offset-4 hover:underline">
              Privacy
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="underline-offset-4 hover:underline">
              Terms
            </Link>{" "}
            ·{" "}
            <Link href="/safety" className="underline-offset-4 hover:underline">
              Safety
            </Link>
          </p>
        </div>
        <aside className="relative hidden overflow-hidden bg-panel lg:block" aria-hidden>
          <div className="absolute -left-20 top-10 size-96 rounded-full bg-coral/30 blur-3xl" />
          <div className="absolute -right-10 bottom-0 size-[28rem] rounded-full bg-lavender/25 blur-3xl" />
          <div className="relative flex h-full flex-col justify-center px-16">
            <p className="font-display text-5xl font-extrabold leading-tight text-cream">
              Your people.
              <br />
              Your pace.
              <br />
              <span className="text-coral">Your story.</span>
            </p>
            <div className="mt-12 grid max-w-md grid-cols-3 gap-3">
              {["amara-1", "femi-1", "zainab-1", "ebuka-1", "ope-1", "simi-1"].map((s, i) => (
                <ProfileArt key={s} seed={s} name={s.split("-")[0]!} className={`aspect-[3/4] w-full text-xl ${i % 2 ? "translate-y-6" : ""}`} />
              ))}
            </div>
            <ul className="mt-16 space-y-3 text-sm text-cream/80">
              <li className="flex items-center gap-2">
                <Users className="size-4 text-lavender" /> Friends, activity partners and dates in one place
              </li>
              <li className="flex items-center gap-2">
                <Heart className="size-4 text-coral" /> Intentions shown up front, so nobody wastes time
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-mint-deep" /> Verification, reporting and privacy controls
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="size-4 text-lavender" /> Illustrations are generated art, not real people
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </Providers>
  );
}
