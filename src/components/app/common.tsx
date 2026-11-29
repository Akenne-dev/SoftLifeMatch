"use client";

import { BadgeCheck, Flag, FlaskConical, Heart, Loader2, MessageCircle, Users } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Dialog, DialogContent, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import { ProfileArt } from "@/components/ui/profile-art";
import type { Intention, ReportReason } from "@/graphql/generated/graphql";
import { INTENTION_INFO, REPORT_REASONS } from "@/lib/constants";

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-strong">{eyebrow}</p> : null}
        <h1 className="font-display text-3xl font-extrabold text-plum sm:text-4xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-plum-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

const INTENT_TONE: Record<Intention, "lavender" | "mint" | "coral" | "warning" | "plum" | "neutral"> = {
  FRIENDSHIP: "lavender",
  ACTIVITY_PARTNER: "mint",
  CASUAL: "coral",
  SLOW_DATING: "warning",
  SERIOUS: "plum",
  UNCERTAIN: "neutral",
};

export function IntentionBadges({ intentions, max = 3 }: { intentions: Intention[]; max?: number }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {intentions.slice(0, max).map((i) => (
        <Badge key={i} tone={INTENT_TONE[i]}>
          {INTENTION_INFO[i].short}
        </Badge>
      ))}
    </div>
  );
}

export function TrustBadges({ verified, demo }: { verified?: boolean; demo?: boolean }) {
  return (
    <>
      {verified ? (
        <Badge tone="verified" title="Photo verified by a moderator">
          <BadgeCheck /> Verified
        </Badge>
      ) : null}
      {demo ? (
        <Badge tone="demo" title="Fictional demonstration account">
          <FlaskConical /> Demo persona
        </Badge>
      ) : null}
    </>
  );
}

export function ReportDialog({
  open,
  onOpenChange,
  title,
  onSubmit,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  onSubmit: (reason: ReportReason, details: string) => void;
  busy?: boolean;
}) {
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [details, setDetails] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description="Reports are confidential. The person won't know who reported them. If you're in danger, contact emergency services (112) first.">
        <div className="space-y-4">
          <Field label="What's wrong?">
            {(p) => (
              <NativeSelect {...p} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
                {REPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Anything else we should know? (optional)">{(p) => <Textarea {...p} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => onSubmit(reason, details)} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Flag />} Send report
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Celebration overlay shown when a like becomes a mutual match. */
export function MatchCelebration({
  match,
  onClose,
}: {
  match: { id: string; mode: "DATING" | "FRIENDSHIP"; conversationId?: string | null; name: string; seed: string; photoUrl?: string | null; demoAutoReply?: boolean } | null;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {match ? (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-plum/70 p-6 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="New match">
          <motion.div initial={reduce ? false : { scale: 0.8, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", duration: 0.6 }} className="w-full max-w-sm rounded-[var(--radius-panel)] bg-white p-8 text-center shadow-lift" data-mode={match.mode}>
            <div className="relative mx-auto w-fit">
              <ProfileArt seed={match.seed} name={match.name} photoUrl={match.photoUrl} className="size-28 text-2xl" rounded="rounded-full" />
              <span className="absolute -bottom-2 -right-2 grid size-11 place-items-center rounded-full bg-accent-strong text-white shadow-glow">
                {match.mode === "DATING" ? <Heart className="size-5" /> : <Users className="size-5" />}
              </span>
            </div>
            <h2 className="mt-6 font-display text-3xl font-extrabold text-plum">{match.mode === "DATING" ? "It's a match!" : "New friend!"}</h2>
            <p className="mt-2 text-plum-muted">You and {match.name} both said yes. Say hi whenever you&apos;re ready, no pressure.</p>
            {match.demoAutoReply ? <p className="mt-2 text-xs font-semibold text-[#7a5600]">Demo persona: this like-back was automatic.</p> : null}
            <div className="mt-6 grid gap-2">
              {match.conversationId ? (
                <Button asChild variant="accent" size="lg">
                  <Link href={`/app/messages/${match.conversationId}`}>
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

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-bold text-plum">{children}</h2>
      {action}
    </div>
  );
}
