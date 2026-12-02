import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Nudges members who aren't verified yet. Verified members get a tick beside their name everywhere. */
export function GetVerifiedCard({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-verified/40 bg-iris p-4", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-verified">
        <BadgeCheck className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold text-ink">Get verified</p>
        <p className="text-sm text-ink-muted">
          {compact ? "Take one selfie and earn a tick beside your name." : "Take one quick selfie. Once a moderator approves it, a verified tick shows beside your name for everyone, and people trust you faster."}
        </p>
      </div>
      <Button asChild variant="accent" size="sm">
        <Link href="/app/settings#verification">Verify me</Link>
      </Button>
    </div>
  );
}
