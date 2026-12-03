"use client";

import { BadgeCheck, Flag, Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Dialog, DialogContent, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import type { Intention, ReportReason } from "@/graphql/generated/graphql";
import { ENERGY_LEVELS, INTENTION_INFO, REPORT_REASONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-ink">{eyebrow}</p> : null}
        <h1 className="font-display text-3xl font-extrabold text-ink sm:text-4xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-ink-muted">{description}</p> : null}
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

/** What someone is looking for, labelled, and optionally their connection energy underneath. */
export function IntentionBadges({ intentions, max = 3, energy }: { intentions: Intention[]; max?: number; energy?: number[] }) {
  const pace = (energy ?? []).map((l) => ENERGY_LEVELS[l - 1]?.label).filter(Boolean).join(" · ");
  return (
    <div className="space-y-1.5">
      {intentions.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">Intention:</span>
          {intentions.slice(0, max).map((i) => (
            <Badge key={i} tone={INTENT_TONE[i]}>
              {INTENTION_INFO[i].short}
            </Badge>
          ))}
        </div>
      ) : null}
      {pace ? (
        <p className="text-xs font-semibold text-ink-muted">
          Connection energy: <span className="text-ink">{pace}</span>
        </p>
      ) : null}
    </div>
  );
}

/** The tick that sits beside a verified member's name, wherever their name appears. */
export function VerifiedTick({ verified, className }: { verified?: boolean; className?: string }) {
  return verified ? (
    <svg viewBox="0 0 24 24" className={cn("inline-block size-[0.9em] min-w-3.5 shrink-0 align-[-0.12em] text-[#1d9bf0]", className)} aria-label="Verified" role="img">
      <path fill="currentColor" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91C2.88 9.33 2 10.57 2 12s.88 2.67 2.19 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34Z" />
      <path fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" d="m7.9 12.3 2.8 2.9 5.5-6" />
    </svg>
  ) : null;
}

export function TrustBadges({ verified }: { verified?: boolean }) {
  return verified ? (
    <Badge tone="verified" title="Photo verified by a moderator">
      <BadgeCheck /> Verified
    </Badge>
  ) : null;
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

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-bold text-ink">{children}</h2>
      {action}
    </div>
  );
}
