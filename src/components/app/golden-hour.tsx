"use client";

import { Lock, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { useQuery } from "urql";
import { Card } from "@/components/ui/primitives";
import { GoldenHourQuery } from "@/graphql/documents/extras";
import { countdown, useNow } from "@/lib/use-now";

/** The day's handpicked match is revealed at 7pm Nigerian time and you have until midnight to say yes. */
export function GoldenHour({ children, hasPick }: { children: ReactNode; hasPick: boolean }) {
  const now = useNow(1000);
  const [{ data }] = useQuery({ query: GoldenHourQuery });
  const g = data?.goldenHour;
  if (!g || !now) return <Card className="h-40 animate-pulse" aria-hidden />;
  const reveal = new Date(g.revealAt).getTime();
  const close = new Date(g.closesAt).getTime();
  const open = now >= reveal && now < close;
  if (open) {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 rounded-full bg-accent-soft px-4 py-2 text-sm font-semibold text-ink">
          <Sparkles className="size-4 text-accent-ink" aria-hidden /> Golden Hour is on! Say yes before midnight ({countdown(close - now)} left)
        </p>
        {children}
      </div>
    );
  }
  return (
    <Card className="relative overflow-hidden p-6 text-center">
      <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-accent-soft text-accent-ink">
        <Lock className="size-6" />
      </span>
      <p className="mt-3 font-display text-lg font-extrabold text-ink">Your Golden Hour match {hasPick ? "is waiting" : "is on the way"}</p>
      <p className="mt-1 text-sm text-ink-muted">Revealed every day at 7pm. {now < reveal ? `Opens in ${countdown(reveal - now)}.` : "Come back tomorrow at 7pm."}</p>
    </Card>
  );
}
