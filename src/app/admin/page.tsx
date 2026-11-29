"use client";

import Link from "next/link";
import { useQuery } from "urql";
import { SignupsChart } from "@/components/admin/signups-chart";
import { AnnouncementCard } from "@/components/admin/announcement-card";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Card, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminDashboardQuery, AdminFinanceQuery } from "@/graphql/documents/trust";
import { formatKoboClient } from "@/lib/money";
import { cn } from "@/lib/utils";

function Stat({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "attention" }) {
  const body = (
    <Card className={cn("p-4", href && "transition hover:shadow-lift")}>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className={cn("mt-1 font-display text-3xl font-extrabold tabular-nums", tone === "attention" && value > 0 ? "text-danger" : "text-ink")}>{value.toLocaleString()}</p>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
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
      <h1 className="font-display text-3xl font-extrabold text-ink">Dashboard</h1>
      <section aria-label="Needs attention" className="grid gap-3 sm:grid-cols-3">
        <Stat label="Open reports" value={s.openReports} href="/admin/reports" tone="attention" />
        <Stat label="Pending photo verifications" value={s.pendingVerifications} href="/admin/verifications" tone="attention" />
        <Stat label="Open activity reports" value={s.openActivityReports} href="/admin/reports" tone="attention" />
      </section>
      <section aria-label="Community" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Registered members" value={s.totalUsers} />
        <Stat label="Active in last 7 days" value={s.activeUsers7d} />
        <Stat label="New in last 7 days" value={s.newUsers7d} />
        <Stat label="Photo-verified members" value={s.photoVerifiedUsers} />
        <Stat label="Matches (7 days)" value={s.matches7d} />
        <Stat label="Messages (7 days)" value={s.messages7d} />
        <Stat label="Suspended accounts" value={s.suspendedUsers} href="/admin/users" />
        <Stat label="Banned accounts" value={s.bannedUsers} href="/admin/users" />
      </section>
      <Card className="p-5">
        <SignupsChart data={s.signupsByDay} />
      </Card>
      {isAdmin ? <AnnouncementCard /> : null}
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
