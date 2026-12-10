"use client";

import { motion, useReducedMotion, MotionConfig } from "motion/react";
import { Loader2, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { ClaimOwambeBonusMutation, OwambeQuery } from "@/graphql/documents/extras";
import { naira } from "@/lib/softcash";
import { countdown, useNow } from "@/lib/use-now";

const DROPS = Array.from({ length: 14 }, (_, i) => ({ left: (i * 29 + 5) % 100, delay: (i % 7) * 0.45, size: 1.1 + ((i * 3) % 4) * 0.35 }));

/** Every Saturday 8pm to 9pm (Nigerian time): a countdown all week, then cash rain, a free bonus and live leaderboards. */
function OwambeBannerInner() {
  const reduce = useReducedMotion();
  const now = useNow(1000);
  const [{ data }, refetch] = useQuery({ query: OwambeQuery, requestPolicy: "cache-and-network" });
  const [claim, doClaim] = useMutation(ClaimOwambeBonusMutation);
  const o = data?.owambe;
  const start = o ? new Date(o.startsAt).getTime() : 0;
  const end = o ? new Date(o.endsAt).getTime() : 0;
  const live = Boolean(o && now && now >= start && now < end);

  // Ask again when the hour starts or ends, so the banner switches by itself.
  useEffect(() => {
    if (!o || !now) return;
    const next = now < start ? start : now < end ? end : 0;
    if (!next) return;
    const id = setTimeout(() => refetch({ requestPolicy: "network-only" }), Math.max(500, next - now + 800));
    return () => clearTimeout(id);
  }, [o, now, start, end, refetch]);

  if (!o || !now) return null;
  if (!live && start - now > 3 * 86_400_000) return null; // only worth showing in the last three days before it

  async function claimBonus() {
    const res = await doClaim({});
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success("₦10,000,000 added to your wallet!");
      refetch({ requestPolicy: "network-only" });
    }
  }

  return (
    <section aria-label="Owambe Hour" className="theme-wine wine-wash relative overflow-hidden rounded-[var(--radius-card)] p-5">
      {live && !reduce
        ? DROPS.map((d, i) => (
            <motion.span key={i} aria-hidden className="pointer-events-none absolute -top-8 leading-none" style={{ left: `${d.left}%`, fontSize: `${d.size}rem` }} animate={{ y: [0, 240], opacity: [0, 1, 1, 0], rotate: [0, 40] }} transition={{ duration: 2.6, delay: d.delay, repeat: Infinity, ease: "easeIn" }}>
              💸
            </motion.span>
          ))
        : null}
      <div className="relative flex flex-wrap items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-coral/90 text-plum"><PartyPopper className="size-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold text-ink">{live ? "Owambe Hour is LIVE!" : "Owambe Hour is coming"}</p>
          <p className="text-sm text-ink/85">
            {live ? `Ends in ${countdown(end - now)}. Claim your free ${naira(o.bonusAmount)}, then spray somebody!` : `Saturday, 8pm to 9pm. Starts in ${countdown(start - now)}. Free ${naira(o.bonusAmount)}, cash rain and live leaderboards.`}
          </p>
        </div>
        {live ? (
          <div className="flex gap-2">
            {o.canClaimBonus ? (
              <Button variant="accent" onClick={claimBonus} disabled={claim.fetching}>
                {claim.fetching ? <Loader2 className="animate-spin" /> : null} Claim {naira(o.bonusAmount)}
              </Button>
            ) : (
              <span className="self-center text-sm font-semibold text-ink/80">Bonus claimed ✔</span>
            )}
            <Button asChild variant="outline">
              <Link href="/app/softcash">Spray</Link>
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Honours the device's "reduce motion" setting. */
export function OwambeBanner() {
  return (
    <MotionConfig reducedMotion="user">
      <OwambeBannerInner />
    </MotionConfig>
  );
}
