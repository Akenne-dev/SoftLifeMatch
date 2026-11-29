"use client";

import {
  Bell,
  Bot,
  Compass,
  Crown,
  Dna,
  FlaskConical,
  Gift,
  Heart,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Settings,
  Sparkles,
  User,
  Users,
  CalendarHeart,
  Camera,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useSubscription } from "urql";
import { Logo } from "@/components/marketing/logo";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { ErrorNotice, Spinner } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AppShellQuery, LogoutMutation, NotificationReceivedSubscription, SwitchModeMutation } from "@/graphql/documents/account";
import type { AppShellQuery as AppShellData, DiscoveryMode } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

type Viewer = NonNullable<AppShellData["me"]>;
interface ShellValue {
  viewer: Viewer;
  config: AppShellData["appConfig"];
  unread: AppShellData["unreadCounts"];
  mode: DiscoveryMode;
  refresh: () => void;
}

const ShellContext = createContext<ShellValue | null>(null);

export function useShell(): ShellValue {
  const v = useContext(ShellContext);
  if (!v) throw new Error("useShell must be used inside the app shell");
  return v;
}

const PRIMARY = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/discover", label: "Discover", icon: Compass },
  { href: "/app/activities", label: "Activities", icon: CalendarHeart },
  { href: "/app/chemistry", label: "Chemistry", icon: Sparkles },
  { href: "/app/matches", label: "Matches", icon: Heart, badge: "likes" as const },
  { href: "/app/messages", label: "Messages", icon: MessageCircle, badge: "messages" as const },
  { href: "/app/moments", label: "Moments", icon: Camera },
  { href: "/app/gifts", label: "Gifts", icon: Gift },
  { href: "/app/profile", label: "Profile", icon: User },
];

const SECONDARY = [
  { href: "/app/love-dna", label: "Love DNA", icon: Dna },
  { href: "/app/vibe-check", label: "Vibe Check", icon: Sparkles },
  { href: "/app/cupid", label: "Cupid AI", icon: Bot },
  { href: "/app/double-dates", label: "Double Dates", icon: HeartHandshake },
  { href: "/app/premium", label: "Plans", icon: Crown },
  { href: "/app/settings", label: "Settings & safety", icon: Settings },
];

const MOBILE = [PRIMARY[0]!, PRIMARY[1]!, PRIMARY[2]!, PRIMARY[5]!];

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);
}

function ModeSwitcher({ mode, onChange, busy }: { mode: DiscoveryMode; onChange: (m: DiscoveryMode) => void; busy: boolean }) {
  const reduce = useReducedMotion();
  const pillId = useId(); // each switcher (sidebar, top bar) animates its own pill
  const options: { value: DiscoveryMode; label: string; icon: typeof Heart }[] = [
    { value: "DATING", label: "Dating", icon: Heart },
    { value: "COMBINED", label: "Both", icon: Sparkles },
    { value: "FRIENDSHIP", label: "Friends", icon: Users },
  ];
  return (
    <div className="flex rounded-full bg-plum/6 p-1" role="radiogroup" aria-label="Connection mode">
      {options.map((o) => {
        const active = mode === o.value;
        const I = o.icon;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            disabled={busy}
            onClick={() => !active && onChange(o.value)}
            className={cn("relative flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors", active ? "text-white" : "text-plum-muted hover:text-plum")}
          >
            {active ? <motion.span layoutId={pillId} className="absolute inset-0 rounded-full bg-accent-strong" transition={{ type: "spring", duration: reduce ? 0 : 0.45 }} /> : null}
            <span className="relative flex items-center gap-1.5">
              <I className="size-3.5" /> {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-unread px-1.5 text-[11px] font-bold text-white">{n > 99 ? "99+" : n}</span>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [{ data, error }, refetch] = useQuery({ query: AppShellQuery });
  const [switchState, switchMode] = useMutation(SwitchModeMutation);
  const [, logout] = useMutation(LogoutMutation);
  const [moreOpen, setMoreOpen] = useState(false);

  useSubscription({ query: NotificationReceivedSubscription, pause: !data?.me }, (_prev, event) => {
    const n = event.notificationReceived;
    toast(n.title, { description: n.body ?? undefined, action: n.link ? { label: "View", onClick: () => router.push(n.link!) } : undefined });
    refetch({ requestPolicy: "network-only" });
    return event;
  });

  const viewer = data?.me ?? null;
  const mode = viewer?.profile?.currentMode ?? "COMBINED";

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  useEffect(() => {
    if (!data) return;
    if (!data.me) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!data.me.onboardingCompleted) router.replace("/onboarding");
  }, [data, pathname, router]);

  if (error && !data) {
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />
      </div>
    );
  }
  if (!viewer || !viewer.onboardingCompleted || !data) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }

  async function changeMode(m: DiscoveryMode) {
    const res = await switchMode({ mode: m });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success(m === "DATING" ? "Dating mode on" : m === "FRIENDSHIP" ? "Friendship & activity mode on" : "Showing both modes");
      refetch({ requestPolicy: "network-only" });
    }
  }

  async function signOut() {
    await logout({});
    router.replace("/");
    router.refresh();
  }

  const unread = data.unreadCounts;
  const value: ShellValue = { viewer, config: data.appConfig, unread, mode, refresh: () => refetch({ requestPolicy: "network-only" }) };
  const isStaff = viewer.role !== "USER";
  const p = viewer.profile;

  const navLink = (item: (typeof PRIMARY)[number] | (typeof SECONDARY)[number]) => {
    const active = isActive(pathname, item.href);
    const I = item.icon;
    const badge = "badge" in item && item.badge ? unread[item.badge] : 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={() => setMoreOpen(false)}
        className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition", active ? "bg-accent-soft text-accent-ink" : "text-plum/75 hover:bg-plum/5 hover:text-plum")}
      >
        <I className="size-5" /> {item.label}
        <CountBadge n={badge} />
      </Link>
    );
  };

  return (
    <ShellContext.Provider value={value}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[272px_1fr]">
        <a href="#app-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-plum focus:px-4 focus:py-2 focus:text-cream">
          Skip to content
        </a>

        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh flex-col gap-4 overflow-y-auto border-r border-plum/8 bg-white/70 px-4 py-5 backdrop-blur lg:flex" aria-label="App navigation">
          <Link href="/app" className="px-2" aria-label="SoftLifeMatch home">
            <Logo />
          </Link>
          <ModeSwitcher mode={mode} onChange={changeMode} busy={switchState.fetching} />
          <nav className="space-y-0.5" aria-label="Main">
            {PRIMARY.map(navLink)}
          </nav>
          <div className="h-px bg-plum/8" />
          <nav className="space-y-0.5" aria-label="More">
            {SECONDARY.map(navLink)}
            {isStaff ? navLink({ href: "/admin", label: "Trust & safety", icon: LayoutDashboard }) : null}
          </nav>
          <div className="mt-auto flex items-center gap-3 rounded-2xl bg-cream p-3">
            <Avatar seed={p?.avatarSeed ?? viewer.id} name={p?.displayName ?? "You"} photoUrl={p?.photos[0]?.url} verified={p?.isPhotoVerified} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-plum">{p?.displayName}</p>
              <p className="truncate text-xs text-plum-muted">{viewer.email}</p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={signOut} aria-label="Log out">
              <LogOut />
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-30 border-b border-plum/8 bg-cream/85 backdrop-blur-lg">
            <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
              <Link href="/app" className="lg:hidden" aria-label="Home">
                <Logo className="[&_span:last-child]:hidden sm:[&_span:last-child]:inline" />
              </Link>
              <div className="flex-1 lg:max-w-xs">
                <div className="lg:hidden">
                  <ModeSwitcher mode={mode} onChange={changeMode} busy={switchState.fetching} />
                </div>
              </div>
              <div className="ml-auto flex items-center gap-1">
                {switchState.fetching ? <Loader2 className="size-4 animate-spin text-plum-muted" /> : null}
                <Button asChild variant="ghost" size="icon" aria-label={`Notifications${unread.notifications ? `, ${unread.notifications} unread` : ""}`}>
                  <Link href="/app/notifications" className="relative">
                    <Bell />
                    {unread.notifications ? <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-unread ring-2 ring-cream" /> : null}
                  </Link>
                </Button>
                <Link href="/app/profile" className="hidden sm:block lg:hidden" aria-label="Your profile">
                  <Avatar seed={p?.avatarSeed ?? viewer.id} name={p?.displayName ?? "You"} photoUrl={p?.photos[0]?.url} size={36} />
                </Link>
              </div>
            </div>
            {data.appConfig.demoMode ? (
              <div className="flex items-center justify-center gap-2 bg-[#fff4d6] px-4 py-1.5 text-center text-xs font-medium text-[#6b4c00]">
                <FlaskConical className="size-3.5 shrink-0" /> Demo mode: fictional data. Demo personas may respond automatically so you can try features solo.
              </div>
            ) : null}
            {viewer.status !== "ACTIVE" ? (
              <div className="bg-[#fde3e5] px-4 py-2 text-center text-sm font-medium text-danger">
                {viewer.status === "PENDING_DELETION" ? (
                  <>
                    Your account is scheduled for deletion.{" "}
                    <Link href="/app/settings" className="underline">
                      Cancel deletion
                    </Link>
                  </>
                ) : viewer.status === "SUSPENDED" ? (
                  `Your account is suspended${viewer.suspendedUntil ? ` until ${new Date(viewer.suspendedUntil).toLocaleDateString()}` : ""}. ${viewer.statusReason ?? ""}`
                ) : (
                  `Your account is restricted. ${viewer.statusReason ?? ""}`
                )}
              </div>
            ) : null}
          </header>

          <main id="app-main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
            {children}
          </main>
        </div>

        {/* Mobile bottom navigation */}
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-plum/8 bg-white/95 backdrop-blur-lg lg:hidden" aria-label="Main">
          <ul className="grid grid-cols-5">
            {MOBILE.map((item) => {
              const active = isActive(pathname, item.href);
              const I = item.icon;
              const badge = "badge" in item && item.badge ? unread[item.badge] : 0;
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold", active ? "text-accent-strong" : "text-plum-muted")}>
                    <I className="size-6" />
                    {item.label}
                    {badge ? <span className="absolute right-[28%] top-1.5 size-2.5 rounded-full bg-unread" /> : null}
                  </Link>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} className="flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-plum-muted">
                <MoreHorizontal className="size-6" />
                More
                {unread.likes ? <span className="absolute size-2.5 translate-x-3 rounded-full bg-unread" /> : null}
              </button>
            </li>
          </ul>
        </nav>

        {moreOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
            <button className="absolute inset-0 bg-plum/40" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
            <div className="safe-bottom absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-[var(--radius-panel)] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-lg font-bold text-plum">More</p>
                <Button variant="ghost" size="icon-sm" onClick={() => setMoreOpen(false)} aria-label="Close">
                  <X />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {[...PRIMARY.filter((i) => !MOBILE.includes(i)), ...SECONDARY].map(navLink)}
                {isStaff ? navLink({ href: "/admin", label: "Trust & safety", icon: LayoutDashboard }) : null}
              </div>
              <Button variant="outline" className="mt-4 w-full" onClick={signOut}>
                <LogOut /> Log out
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </ShellContext.Provider>
  );
}
