"use client";

import { ArrowRight, BadgeCheck, Check, ChevronRight, Flag, Megaphone, Users } from "lucide-react";
import Link from "next/link";
import { useQuery } from "urql";
import { SignupsChart } from "@/components/admin/signups-chart";
import { AnnouncementCard } from "@/components/admin/announcement-card";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Card, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminDashboardQuery, AdminFinanceQuery, AuditLogsQuery, ModerationQueueQuery, VerificationQueueQuery } from "@/graphql/documents/trust";
import { formatKoboClient } from "@/lib/money";
import { cn } from "@/lib/utils";

function Stat({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "attention" }) {
  const body = (
    <div className={cn("h-full rounded-2xl border border-ink/8 theme-ivory px-4 py-3 shadow-soft", href && "transition hover:shadow-lift")}>
      <p className="text-xs text-ink-muted sm:text-sm">{label}</p>
      <p className={cn("mt-1 font-display text-2xl font-extrabold tabular-nums sm:text-3xl", tone === "attention" && value > 0 ? "text-accent-ink" : "text-ink")}>{value.toLocaleString()}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? "" : "s"} ago` : new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};

/** What needs a moderator now: photo verifications and open reports, oldest first. */
function ModerationQueuePanel() {
  const [{ data: v }] = useQuery({ query: VerificationQueueQuery, requestPolicy: "cache-and-network" });
  const [{ data: r }] = useQuery({ query: ModerationQueueQuery, variables: { status: "OPEN" }, requestPolicy: "cache-and-network" });
  const items = [
    ...(v?.verificationQueue ?? []).map((x) => ({ id: `v${x.id}`, icon: BadgeCheck, title: "Photo verification", isNew: true, detail: `${x.user.displayName} · submitted ${ago(x.createdAt)}`, href: "/admin/verifications", at: x.createdAt })),
    ...(r?.moderationQueue.nodes ?? []).map((x) => ({ id: `r${x.id}`, icon: Flag, title: `Reported ${x.targetKind.toLowerCase().replace(/_/g, " ")}`, isNew: false, detail: `${x.reason.toLowerCase().replace(/_/g, " ")}${x.priorReportsAgainstTarget ? ` (${x.priorReportsAgainstTarget + 1} reports)` : ""} · ${ago(x.createdAt)}`, href: "/admin/reports", at: x.createdAt })),
  ].sort((a, b) => (a.at < b.at ? -1 : 1));
  return (
    <section aria-labelledby="queue-title" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="queue-title" className="font-display font-bold text-ink">Moderation queue ({items.length})</h2>
        <Link href="/admin/reports" className="flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline">View all <ArrowRight className="size-3.5" /></Link>
      </div>
      {items.length ? (
        <ul className="divide-y divide-ink/8">
          {items.slice(0, 4).map((i) => {
            const QIcon = i.icon;
            return (
              <li key={i.id}>
                <Link href={i.href} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft/70 text-accent-ink"><QIcon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{i.title}{i.isNew ? <span className="ml-1 text-xs font-semibold text-accent-ink">(New)</span> : null}</span>
                    <span className="block truncate text-xs text-ink-muted">{i.detail}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-ink-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl bg-success/10 p-3 text-sm text-success">All clear. Nothing is waiting for review.</p>
      )}
    </section>
  );
}

function RecentAudit() {
  const [{ data }] = useQuery({ query: AuditLogsQuery, variables: {}, requestPolicy: "cache-and-network" });
  const rows = (data?.auditLogs.nodes ?? []).slice(0, 4);
  return (
    <section aria-labelledby="audit-title" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="audit-title" className="font-display font-bold text-ink">Recent audit activity</h2>
        <Link href="/admin/audit" className="flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline">View log <ArrowRight className="size-3.5" /></Link>
      </div>
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((a) => (
            <li key={a.id} className="flex items-start gap-2.5 text-xs">
              <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success/15 text-success"><Check className="size-3" strokeWidth={3} /></span>
              <span className="min-w-0 flex-1 text-ink">
                {a.action.replace(/[._]/g, " ")}
                {a.actor ? <span className="text-ink-muted"> · {a.actor.displayName}</span> : null}
              </span>
              <span className="shrink-0 text-ink-muted">{new Date(a.createdAt).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">No staff actions recorded yet.</p>
      )}
    </section>
  );
}

export default function AdminDashboard() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: AdminDashboardQuery });
  const isAdmin = data?.me?.role === "ADMIN";
  const [{ data: finance }] = useQuery({ query: AdminFinanceQuery, pause: !isAdmin });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  const s = data?.adminStats;
  if (!s) return null;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Dashboard</h1>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr] xl:items-start">
        <div className="space-y-3">
          <section aria-label="Needs attention" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Open reports" value={s.openReports} href="/admin/reports" tone="attention" />
            <Stat label="Pending photo verifications" value={s.pendingVerifications} href="/admin/verifications" tone="attention" />
            <Stat label="Open activity reports" value={s.openActivityReports} href="/admin/reports" tone="attention" />
          </section>
          <section aria-label="Community" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Registered members" value={s.totalUsers} />
            <Stat label="Active in last 7 days" value={s.activeUsers7d} />
            <Stat label="New in last 7 days" value={s.newUsers7d} />
            <Stat label="Photo-verified members" value={s.photoVerifiedUsers} />
            <Stat label="Matches (7 days)" value={s.matches7d} />
            <Stat label="Messages (7 days)" value={s.messages7d} />
            <Stat label="Suspended accounts" value={s.suspendedUsers} href="/admin/users" />
            <Stat label="Banned accounts" value={s.bannedUsers} href="/admin/users" />
          </section>
          <div className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft">
            <SignupsChart data={s.signupsByDay} />
          </div>
        </div>
        <div className="space-y-3">
          <ModerationQueuePanel />
          {isAdmin ? <RecentAudit /> : null}
          <section aria-labelledby="quick-title" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft">
            <h2 id="quick-title" className="mb-2 font-display font-bold text-ink">Quick actions</h2>
            <div className="flex flex-wrap gap-2">
              <Link href="/admin/reports" className="inline-flex items-center gap-1.5 rounded-full bg-accent-strong px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"><Flag className="size-3.5" /> Review reports</Link>
              <Link href="/admin/verifications" className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent-strong/40"><BadgeCheck className="size-3.5" /> Verify photos</Link>
              <Link href="/admin/users" className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent-strong/40"><Users className="size-3.5" /> Manage users</Link>
              {isAdmin ? <a href="#announcement" className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent-strong/40"><Megaphone className="size-3.5" /> Send announcement</a> : null}
            </div>
          </section>
        </div>
      </div>
      {isAdmin ? (
        <div id="announcement" className="scroll-mt-6">
          <AnnouncementCard />
        </div>
      ) : null}
      {isAdmin && finance ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <p className="font-display font-bold text-ink">Gifts</p>
            <p className="mt-1 text-sm text-ink-muted">
              {finance.adminGiftOverview.totalSent.toLocaleString()} sent in total · {finance.adminGiftOverview.sent7d.toLocaleString()} in the last 7 days
            </p>
            <ul className="mt-3 space-y-2">
              {finance.adminGiftOverview.topGifts.map((g) => (
                <li key={g.gift.id} className="flex items-center gap-3 text-sm text-ink">
                  <span className={cn("grid size-8 place-items-center rounded-lg", TONE_CLASSES[g.gift.tone])}>
                    <span aria-hidden className="text-lg leading-none">{g.gift.icon}</span>
                  </span>
                  <span className="flex-1">{g.gift.name}</span>
                  <span className="tabular-nums">{g.count}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <p className="font-display font-bold text-ink">Subscriptions</p>
            {!finance.adminSubscriptionOverview.paymentsConfigured ? <p className="mt-1 text-sm text-warning">Payments are not configured (no Paystack key). No real revenue is possible yet.</p> : null}
            <ul className="mt-3 space-y-2 text-sm text-ink">
              {finance.adminSubscriptionOverview.activeByPlan.map((p) => (
                <li key={p.plan} className="flex justify-between">
                  <span>{p.plan}</span>
                  <span className="tabular-nums">{p.count} active</span>
                </li>
              ))}
              <li className="flex justify-between border-t border-ink/8 pt-2">
                <span>Verified payments (30 days)</span>
                <span className="tabular-nums">
                  {finance.adminSubscriptionOverview.paymentsSucceeded30d} · {formatKoboClient(finance.adminSubscriptionOverview.revenueKobo30d)}
                </span>
              </li>
            </ul>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
