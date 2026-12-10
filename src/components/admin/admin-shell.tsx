"use client";

import { ArrowLeft, BadgeCheck, Flag, Images, LayoutDashboard, ScrollText, Users, CalendarHeart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useClient, useQuery } from "urql";
import { PageBack, useTrackPages } from "@/components/app/page-back";
import { Logo } from "@/components/marketing/logo";
import { Spinner } from "@/components/ui/primitives";
import { AppShellQuery } from "@/graphql/documents/account";
import { AdminAttentionQuery } from "@/graphql/documents/trust";
import { cn } from "@/lib/utils";

type Badge = "verifications" | "reports";

const NAV: { href: string; label: string; icon: typeof Flag; adminOnly?: boolean; badge?: Badge }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/reports", label: "Reports", icon: Flag, badge: "reports" },
  { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck, badge: "verifications" },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/content", label: "Content", icon: Images },
  { href: "/admin/events", label: "Public events", icon: CalendarHeart },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, adminOnly: true },
];

/**
 * Admin chrome. Hiding this UI from non-staff is only a courtesy: every admin
 * GraphQL operation enforces MODERATOR/ADMIN on the server.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useTrackPages();
  const router = useRouter();
  const [{ data, fetching }] = useQuery({ query: AppShellQuery });
  const isStaff = Boolean(data?.me && data.me.role !== "USER");
  // What's waiting for a moderator: checked when a page opens, then every 30 seconds.
  const client = useClient();
  const [waiting, setWaiting] = useState({ verifications: 0, reports: 0 });
  useEffect(() => {
    if (!isStaff) return;
    let cancelled = false;
    const check = () =>
      void client
        .query(AdminAttentionQuery, {}, { requestPolicy: "network-only" })
        .toPromise()
        .then((res) => {
          if (!cancelled && res.data) setWaiting({ verifications: res.data.adminAttention.pendingVerifications, reports: res.data.adminAttention.openReports });
        });
    check();
    const timer = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [client, isStaff, pathname]);
  const counts: Record<Badge, number> = waiting;

  useEffect(() => {
    document.documentElement.dataset.mode = "COMBINED";
    // Signed out, or not staff: the admin sign-in page explains and offers a way in.
    if (data && (!data.me || data.me.role === "USER")) router.replace("/admin/login");
  }, [data, router]);

  if (fetching && !data) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  const me = data?.me;
  if (!me || me.role === "USER") return null;

  return (
    <div data-themed className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="theme-ivory border-b border-ink/15 p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-b-0">
        <div className="flex items-center justify-between lg:block">
          <Link href="/admin" aria-label="Admin home">
            <Logo />
          </Link>
          <p className="mt-0 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted lg:mt-4">Trust &amp; safety · {me.role.toLowerCase()}</p>
        </div>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin">
          {NAV.filter((n) => !n.adminOnly || me.role === "ADMIN").map((n) => {
            const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
            const I = n.icon;
            const waiting = n.badge ? counts[n.badge] : 0;
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition", active ? "bg-accent-soft text-accent-ink" : waiting ? "bg-unread/10 text-ink hover:bg-unread/15" : "text-ink hover:bg-ink/6")}>
                <I className="size-4" /> {n.label}
                {waiting ? (
                  <span aria-label={`${waiting} waiting`} className="ml-auto grid min-w-5 place-items-center rounded-full bg-unread px-1.5 text-[11px] font-bold leading-5 text-white">
                    {waiting > 99 ? "99+" : waiting}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <Link href="/app" className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-muted hover:text-ink lg:mt-6">
            <ArrowLeft className="size-4" /> Back to app
          </Link>
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8">
        <PageBack home="/admin" />
        {children}
      </main>
    </div>
  );
}
