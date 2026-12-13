"use client";

import {
  Banknote,
  Bell,
  Bot,
  Compass,
  Crown,
  Dna,
  Gift,
  Heart,
  HeartHandshake,
  Home,
  LayoutDashboard,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Settings,
  Sparkles,
  User,
  Users,
  CalendarHeart,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { GiftBurst, type Burst } from "@/components/app/gift-burst";
import { SoftCashWelcome } from "@/components/app/softcash-welcome";
import { toast } from "sonner";
import { useClient, useMutation, useQuery, useSubscription } from "urql";
import { EmailBanner } from "@/components/app/email-banner";
import { LogoutButton } from "@/components/app/logout-button";
import { MatchCelebration, type CelebratedMatch } from "@/components/app/match-celebration";
import { celebratedMatches } from "@/lib/celebrations";
import { Logo } from "@/components/marketing/logo";
import { ChemistryQueueBanner } from "@/components/app/chemistry-queue-banner";
import { PageBack, useTrackPages } from "@/components/app/page-back";
import { IdleLogout } from "@/components/app/idle-logout";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { ErrorNotice, Spinner } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MatchCelebrationQuery } from "@/graphql/documents/connect";
import { AppShellQuery, NotificationReceivedSubscription, SwitchModeMutation } from "@/graphql/documents/account";
import type { AppShellQuery as AppShellData, DiscoveryMode } from "@/graphql/generated/graphql";
import { syncPush } from "@/lib/push";
import { ThemeButton } from "@/components/app/theme-toggle";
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
  { href: "/app/activities", label: "Activities", icon: CalendarHeart, badge: "activityRequests" as const },
  { href: "/app/chemistry", label: "Chemistry", icon: Sparkles },
  { href: "/app/matches", label: "Matches", icon: Heart, badge: "likes" as const },
  { href: "/app/messages", label: "Messages", icon: MessageCircle, badge: "messages" as const },
  { href: "/app/notifications", label: "Notifications", icon: Bell, badge: "notifications" as const },
  { href: "/app/gifts", label: "Gifts", icon: Gift },
  { href: "/app/softcash", label: "SoftCash", icon: Banknote },
  { href: "/app/profile", label: "Profile", icon: User },
];

const SECONDARY = [
  { href: "/app/wrapped", label: "Weekly Wrapped", icon: Sparkles },
  { href: "/app/love-dna", label: "Love DNA", icon: Dna },
  { href: "/app/vibe-check", label: "Vibe Check", icon: Sparkles },
  { href: "/app/cupid", label: "Cupid AI", icon: Bot },
  { href: "/app/double-dates", label: "Double Dates", icon: HeartHandshake },
  { href: "/app/premium", label: "Plans", icon: Crown },
  { href: "/app/settings", label: "Settings & safety", icon: Settings },
];

const item = (href: string) => PRIMARY.find((i) => i.href === href)!;
/** The phone's bottom bar. "Alerts" is short enough to fit six items on a narrow screen. */
const MOBILE = [item("/app"), item("/app/discover"), item("/app/activities"), item("/app/messages"), item("/app/profile")];

/**
 * Publishes a bar's real height as a CSS variable, so the chat screen can fill
 * exactly the space between the top and bottom bars, whatever notices they show.
 */
function reportHeight(variable: string) {
  return (element: HTMLElement | null) => {
    if (!element) return;
    const update = () => document.documentElement.style.setProperty(variable, `${element.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  };
}
const headerHeight = reportHeight("--header-h");
const bottomNavHeight = reportHeight("--nav-h");

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);
}

function ModeSwitcher({ mode, onChange, busy }: { mode: DiscoveryMode; onChange: (m: DiscoveryMode) => void; busy: boolean }) {
  const options: { value: DiscoveryMode; label: string; icon: typeof Heart }[] = [
    { value: "DATING", label: "Dating", icon: Heart },
    { value: "COMBINED", label: "Both", icon: Sparkles },
    { value: "FRIENDSHIP", label: "Friends", icon: Users },
  ];
  return (
    <div className="flex rounded-full bg-ink/6 p-1" role="radiogroup" aria-label="Connection mode">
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
            className={cn("relative flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-bold transition-colors sm:px-3", active ? "text-white" : "text-ink-muted hover:text-ink")}
          >
            <span aria-hidden className={cn("absolute inset-0 rounded-full bg-accent-strong transition-opacity duration-200", active ? "opacity-100" : "opacity-0")} />
            <span className="relative flex items-center gap-1.5">
              <I className="size-3.5 max-[430px]:hidden" /> {o.label}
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
  useTrackPages();
  const router = useRouter();
  const [{ data, error }, refetch] = useQuery({ query: AppShellQuery });
  const [switchState, switchMode] = useMutation(SwitchModeMutation);
  const [moreOpen, setMoreOpen] = useState(false);

  const client = useClient();
  const [celebrate, setCelebrate] = useState<CelebratedMatch | null>(null);
  const [cashBurst, setCashBurst] = useState<Burst | null>(null);
  const endCashBurst = useCallback(() => setCashBurst(null), []);

  /** The other person sees the match animation too, as it happens. */
  async function celebrateLive(matchId: string) {
    // Give the screen that made the match a moment to show it first.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    if (celebratedMatches.has(matchId)) return;
    const res = await client.query(MatchCelebrationQuery, { id: matchId }, { requestPolicy: "network-only" }).toPromise();
    const m = res.data?.matchDetails;
    if (!m?.otherProfile || celebratedMatches.has(matchId)) return;
    setCelebrate({ id: m.id, mode: m.mode, conversationId: m.conversationId, name: m.otherProfile.displayName, seed: m.otherProfile.avatarSeed, photoUrl: m.otherProfile.photos[0]?.url });
  }

  const signedInId = data?.me?.id;
  useEffect(() => {
    if (signedInId) void syncPush(client).catch(() => undefined);
  }, [signedInId, client]);

  useSubscription({ query: NotificationReceivedSubscription, pause: !data?.me }, (_prev, event) => {
    const n = event.notificationReceived;
    const matchId = n.kind === "NEW_MATCH" ? n.link?.split("/").pop() : null;
    if (matchId) void celebrateLive(matchId);
    // Somebody dashed, sprayed or showered you: a pop-out with the money emoji. The alert is still in your notifications.
    else if (n.kind === "SOFTCASH") {
      const at = n.title.lastIndexOf(" ");
      setCashBurst({ id: n.id, emoji: n.title.slice(at + 1), title: n.title.slice(0, at) });
    }
    // A new match gets the animation instead of a pop-up message.
    // One pop-up per notification (its id), so a repeated delivery updates it instead of stacking a copy.
    else toast(n.title, { id: n.id, description: n.body ?? undefined, action: n.link ? { label: "View", onClick: () => router.push(n.link!) } : undefined });
    refetch({ requestPolicy: "network-only" });
    return event;
  });

  const viewer = data?.me ?? null;
  const mode = viewer?.profile?.currentMode ?? "COMBINED";

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  useEffect(() => {
    if (!data || data.me?.onboardingCompleted) return;
    // What we remember may be out of date (this screen can be kept while you sign in or finish onboarding),
    // so ask the server again before sending anyone away. Acting on the old answer made pages bounce forever.
    let cancelled = false;
    void client
      .query(AppShellQuery, {}, { requestPolicy: "network-only" })
      .toPromise()
      .then((res) => {
        if (cancelled || !res.data) return;
        if (!res.data.me) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        else if (!res.data.me.onboardingCompleted) router.replace("/onboarding");
      });
    return () => {
      cancelled = true;
    };
  }, [data, pathname, router, client]);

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
        className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition", active ? "bg-accent-soft text-accent-ink" : "text-ink/75 hover:bg-ink/5 hover:text-ink")}
      >
        <I className="size-5" /> {item.label}
        <CountBadge n={badge} />
      </Link>
    );
  };

  return (
    <ShellContext.Provider value={value}>
      <div data-themed className="min-h-dvh lg:grid lg:grid-cols-[272px_1fr]">
        <a href="#app-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-panel focus:px-4 focus:py-2 focus:text-cream">
          Skip to content
        </a>

        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh flex-col gap-4 theme-ivory overflow-y-auto px-4 py-5 lg:flex" aria-label="App navigation">
          <Link href="/app" className="px-2" aria-label="SoftLifeMatch home">
            <Logo />
          </Link>
          <ModeSwitcher mode={mode} onChange={changeMode} busy={switchState.fetching} />
          <nav className="space-y-0.5" aria-label="Main">
            {PRIMARY.map(navLink)}
          </nav>
          <div className="h-px bg-ink/8" />
          <nav className="space-y-0.5" aria-label="More">
            {SECONDARY.map(navLink)}
            {isStaff ? navLink({ href: "/admin", label: "Trust & safety", icon: LayoutDashboard }) : null}
          </nav>
          <div className="mt-auto shrink-0 space-y-3 rounded-2xl bg-ink/10 p-3">
            <div className="flex items-center gap-3">
            <Avatar seed={p?.avatarSeed ?? viewer.id} name={p?.displayName ?? "You"} photoUrl={p?.photos[0]?.url} verified={p?.isPhotoVerified} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink">{p?.displayName}</p>
              <p className="truncate text-xs text-ink-muted">{viewer.email}</p>
            </div>
            </div>
            <LogoutButton className="w-full" />
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          {/* Top bar */}
          <header ref={headerHeight} className="theme-ivory sticky top-0 z-30 border-b border-ink/15">
            <div className="mx-auto flex h-14 max-w-6xl lg:h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
              <Link href="/app" className="lg:hidden" aria-label="Home">
                <Logo className="[&_span:last-child]:hidden sm:[&_span:last-child]:inline" />
              </Link>
              <div className="min-w-0 flex-1 lg:max-w-xs">
                <div className="lg:hidden">
                  <ModeSwitcher mode={mode} onChange={changeMode} busy={switchState.fetching} />
                </div>
              </div>
              <div className="ml-auto flex items-center gap-1">
                {switchState.fetching ? <Loader2 className="size-4 animate-spin text-ink-muted" /> : null}
                <Button asChild variant="ghost" size="icon" aria-label={`Notifications${unread.notifications ? `, ${unread.notifications} unread` : ""}`}>
                  <Link href="/app/notifications" className="relative">
                    <Bell />
                    {unread.notifications ? <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-unread ring-2 ring-canvas" /> : null}
                  </Link>
                </Button>
                <ThemeButton className="hidden sm:inline-flex" />
                <LogoutButton compact className="lg:hidden" />
                <Link href="/app/profile" className="hidden sm:block lg:hidden" aria-label="Your profile">
                  <Avatar seed={p?.avatarSeed ?? viewer.id} name={p?.displayName ?? "You"} photoUrl={p?.photos[0]?.url} size={36} />
                </Link>
              </div>
            </div>
            {!viewer.emailVerified ? <EmailBanner email={viewer.email} /> : null}
            {viewer.status !== "ACTIVE" ? (
              <div className="bg-danger/15 px-4 py-2 text-center text-sm font-medium text-danger">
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

          <main id="app-main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-6 sm:px-6 lg:pb-12">
            <IdleLogout />
            <ChemistryQueueBanner />
            <PageBack home="/app" />
            {children}
          </main>
        </div>

        {/* Mobile bottom navigation */}
        <nav ref={bottomNavHeight} className="fixed inset-x-0 bottom-0 z-30 theme-ivory border-t border-ink/15 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
          <ul className="grid grid-cols-6">
            {MOBILE.map((item) => {
              const active = isActive(pathname, item.href);
              const I = item.icon;
              const badge = "badge" in item && item.badge ? unread[item.badge] : 0;
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex flex-col items-center py-1 text-[10px] font-semibold leading-tight", active ? "text-accent-ink" : "text-ink-muted")}>
                    <I className="size-5" />
                    {item.label}
                    {badge ? <span className="absolute right-[28%] top-1.5 size-2.5 rounded-full bg-unread" /> : null}
                  </Link>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} className="flex w-full flex-col items-center py-1 text-[10px] font-semibold leading-tight text-ink-muted">
                <MoreHorizontal className="size-5" />
                More
                {unread.likes ? <span className="absolute size-2.5 translate-x-3 rounded-full bg-unread" /> : null}
              </button>
            </li>
          </ul>
        </nav>

        {moreOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
            <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
            <div className="safe-bottom absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto theme-ivory rounded-t-[var(--radius-panel)] p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-lg font-bold text-ink">More</p>
                <Button variant="ghost" size="icon-sm" onClick={() => setMoreOpen(false)} aria-label="Close">
                  <X />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {[...PRIMARY.filter((i) => !MOBILE.some((m) => m.href === i.href)), ...SECONDARY].map(navLink)}
                {isStaff ? navLink({ href: "/admin", label: "Trust & safety", icon: LayoutDashboard }) : null}
              </div>
              <LogoutButton className="mt-4 w-full" />
            </div>
          </div>
        ) : null}
        <MatchCelebration match={celebrate} onClose={() => setCelebrate(null)} />
        <GiftBurst burst={cashBurst} onDone={endCashBurst} />
        {viewer?.onboardingCompleted ? <SoftCashWelcome name={viewer.profile?.displayName ?? "friend"} /> : null}
      </div>
    </ShellContext.Provider>
  );
}
