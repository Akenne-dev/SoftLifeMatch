"use client";

import { BadgeCheck, Flag, Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Dialog, DialogContent, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import type { Intention, ReportReason } from "@/graphql/generated/graphql";
import { INTENTION_INFO, REPORT_REASONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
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

/** The tick that sits beside a verified member's name, wherever their name appears. */
export function VerifiedTick({ verified, className }: { verified?: boolean; className?: string }) {
  return verified ? (
    <BadgeCheck className={cn("inline-block size-[0.85em] min-w-3.5 shrink-0 align-[-0.1em] text-verified", className)} aria-label="Verified" role="img" />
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
