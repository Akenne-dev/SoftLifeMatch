"use client";

import { ArrowLeft, BadgeCheck, Flag, Images, LayoutDashboard, ScrollText, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useQuery } from "urql";
import { LogoutButton } from "@/components/app/logout-button";
import { Logo } from "@/components/marketing/logo";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner } from "@/components/ui/primitives";
import { AppShellQuery } from "@/graphql/documents/account";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/reports", label: "Reports", icon: Flag },
  { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/content", label: "Content", icon: Images },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, adminOnly: true },
];

/**
 * Admin chrome. Hiding this UI from non-staff is only a courtesy: every admin
 * GraphQL operation enforces MODERATOR/ADMIN on the server.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [{ data, fetching }] = useQuery({ query: AppShellQuery });

  useEffect(() => {
    document.documentElement.dataset.mode = "COMBINED";
    if (data && !data.me) router.replace("/login?next=/admin");
  }, [data, router]);

  if (fetching && !data) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  const me = data?.me;
  if (!me) return null;
  if (me.role === "USER") {
    return (
      <div className="mx-auto max-w-md p-10">
        <EmptyState
          icon={<ShieldAlert />}
          title="Staff only"
          body={`This area is for the SoftLifeMatch team. You're signed in as ${me.email}${me.emailVerified ? "" : ", and that email isn't confirmed yet"}.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/app">Back to the app</Link>
              </Button>
              <LogoutButton />
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="theme-ivory border-b border-ink/15 p-4 lg:sticky lg:top-0 lg:h-dvh lg:border-b-0">
        <div className="flex items-center justify-between lg:block">
          <Link href="/admin" aria-label="Admin home">
            <Logo />
          </Link>
          <p className="mt-0 text-xs font-bold uppercase tracking-wider text-ink lg:mt-3">Trust & safety · {me.role.toLowerCase()}</p>
        </div>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin">
          {NAV.filter((n) => !n.adminOnly || me.role === "ADMIN").map((n) => {
            const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
            const I = n.icon;
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition", active ? "bg-ink/15 text-ink" : "text-ink-muted hover:bg-ink/10 hover:text-ink")}>
                <I className="size-4" /> {n.label}
              </Link>
            );
          })}
          <Link href="/app" className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-muted hover:text-ink lg:mt-6">
            <ArrowLeft className="size-4" /> Back to app
          </Link>
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}
