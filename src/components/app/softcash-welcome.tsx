"use client";

import { motion, useReducedMotion, MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/primitives";
import { MarkSoftCashWelcomeSeenMutation, MySoftCashQuery } from "@/graphql/documents/softcash";
import { naira } from "@/lib/softcash";

/** Shown once to every member: a big, happy "this money has landed in your wallet". */
function SoftCashWelcomeInner({ name }: { name: string }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [{ data }] = useQuery({ query: MySoftCashQuery });
  const [, markSeen] = useMutation(MarkSoftCashWelcomeSeenMutation);
  const [dismissed, setDismissed] = useState(false);
  const wallet = data?.mySoftCash;
  const open = Boolean(wallet && !wallet.welcomeSeen && !dismissed);

  function close(then?: () => void) {
    setDismissed(true);
    void markSeen({});
    then?.();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent title={`Welcome to SoftLifeMatch, ${name}!`} description="You've got a gift waiting.">
        <div className="text-center">
          <motion.div aria-hidden className="text-6xl" initial={reduce ? false : { scale: 0.2, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", bounce: 0.6, duration: 0.8 }}>
            🎉💵🎉
          </motion.div>
          <p className="mt-3 text-sm font-semibold text-ink-muted">Thanks for joining! We just credited your SoftCash wallet with</p>
          <motion.p className="mt-1 font-display text-5xl font-extrabold text-ink" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.25, type: "spring", bounce: 0.5 }}>
            {naira(wallet?.balance ?? 25_000_000)}
          </motion.p>
          <p className="mt-3 text-ink">
            Dash it to your matches and friends, spray the host at an owambe, or surprise anybody who makes you smile. Your wallet tops up every Monday, so spend it freely! 💸
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button variant="accent" onClick={() => close(() => router.push("/app/softcash"))}>
              See my wallet
            </Button>
            <Button variant="ghost" onClick={() => close()}>
              Later
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Honours the device's "reduce motion" setting. */
export function SoftCashWelcome(props: Parameters<typeof SoftCashWelcomeInner>[0]) {
  return (
    <MotionConfig reducedMotion="user">
      <SoftCashWelcomeInner {...props} />
    </MotionConfig>
  );
}
