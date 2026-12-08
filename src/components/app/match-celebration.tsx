"use client";

import { celebratedMatches } from "@/lib/celebrations";
import { Heart, MessageCircle, Users } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { AppShellQuery } from "@/graphql/documents/account";

export interface CelebratedMatch {
  id: string;
  mode: "DATING" | "FRIENDSHIP";
  conversationId?: string | null;
  name: string;
  seed: string;
  photoUrl?: string | null;
}

/** Matches already celebrated in this tab, so a live notification doesn't repeat one. */
export { celebratedMatches } from "@/lib/celebrations";

/**
 * Shown when two people say yes: their pictures slide together and merge into one
 * circle, then their names join.
 */
function MatchCelebrationInner({ match, onClose }: { match: CelebratedMatch | null; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [{ data }] = useQuery({ query: AppShellQuery, requestPolicy: "cache-first", pause: !match });
  const me = data?.me?.profile;
  const myName = me?.displayName ?? "You";

  useEffect(() => {
    if (match) celebratedMatches.add(match.id);
  }, [match]);

  const side = (direction: -1 | 1) => ({
    initial: reduce ? false : { x: direction * 150, rotate: direction * 18, opacity: 0 },
    animate: { x: direction * 30, rotate: 0, opacity: 1 },
    transition: { type: "spring" as const, bounce: 0.35, duration: 0.8 },
  });

  return (
    <AnimatePresence>
      {match ? (
        <motion.div className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-black/75 p-6 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="New match">
          <motion.div initial={reduce ? false : { scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", duration: 0.6 }} className="w-full max-w-sm overflow-hidden rounded-[var(--radius-panel)] theme-ivory p-8 text-center shadow-lift" data-mode={match.mode}>
            <div className="relative mx-auto grid h-40 w-full place-items-center">
              {/* The two pictures arrive from either side… */}
              {reduce ? null : (
                <motion.div className="absolute grid place-items-center" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 1, duration: 0.3 }}>
                  <motion.div className="absolute" {...side(-1)}>
                    <ProfileArt seed={me?.avatarSeed ?? "me"} name={myName} photoUrl={me?.photos[0]?.url} width={112} className="size-28 text-2xl ring-4 ring-surface" rounded="rounded-full" />
                  </motion.div>
                  <motion.div className="absolute" {...side(1)}>
                    <ProfileArt seed={match.seed} name={match.name} photoUrl={match.photoUrl} width={112} className="size-28 text-2xl ring-4 ring-surface" rounded="rounded-full" />
                  </motion.div>
                </motion.div>
              )}
              {/* …and merge into one circle, half each. */}
              <motion.div
                data-testid="merged-picture"
                className="absolute size-36 overflow-hidden rounded-full shadow-glow ring-4 ring-coral"
                initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reduce ? 0 : 0.9, type: "spring", bounce: 0.5, duration: 0.7 }}
              >
                <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                  <ProfileArt seed={me?.avatarSeed ?? "me"} name={myName} photoUrl={me?.photos[0]?.url} className="size-full text-2xl" rounded="rounded-none" />
                </div>
                <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden">
                  <ProfileArt seed={match.seed} name={match.name} photoUrl={match.photoUrl} className="size-full text-2xl" rounded="rounded-none" />
                </div>
                <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-surface" />
              </motion.div>
              <motion.span
                className="absolute bottom-0 grid size-11 place-items-center rounded-full bg-accent-strong text-white shadow-lift"
                initial={reduce ? false : { scale: 0 }}
                animate={{ scale: reduce ? 1 : [0, 1.35, 1] }}
                transition={{ delay: reduce ? 0 : 1.35, duration: 0.5 }}
              >
                {match.mode === "DATING" ? <Heart className="size-5 fill-current" /> : <Users className="size-5" />}
              </motion.span>
            </div>

            <h2 className="mt-5 font-display text-3xl font-extrabold text-ink">{match.mode === "DATING" ? "It's a match!" : "New friend!"}</h2>
            <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 font-display text-2xl font-extrabold text-coral-deep" aria-label={`${myName} and ${match.name}`}>
              <motion.span initial={reduce ? false : { x: -90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: reduce ? 0 : 1.2, type: "spring", duration: 0.7 }}>
                {myName}
              </motion.span>
              <motion.span aria-hidden initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: reduce ? 0 : 1.65, type: "spring", bounce: 0.6 }}>
                {match.mode === "DATING" ? "❤️" : "🤝"}
              </motion.span>
              <motion.span initial={reduce ? false : { x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: reduce ? 0 : 1.2, type: "spring", duration: 0.7 }}>
                {match.name}
              </motion.span>
            </p>
            <p className="mt-2 text-ink-muted">You both said yes. Say hi whenever you&apos;re ready, no pressure.</p>
            <div className="mt-6 grid grid-cols-1 gap-2">
              {match.conversationId ? (
                <Button asChild variant="accent" size="lg">
                  <Link href={`/app/messages/${match.conversationId}`} onClick={onClose}>
                    <MessageCircle /> Send a message
                  </Link>
                </Button>
              ) : null}
              <Button variant="ghost" onClick={onClose}>
                Keep exploring
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Honours the device's "reduce motion" setting. */
export function MatchCelebration(props: Parameters<typeof MatchCelebrationInner>[0]) {
  return (
    <MotionConfig reducedMotion="user">
      <MatchCelebrationInner {...props} />
    </MotionConfig>
  );
}
