"use client";

import { Award, Bell, CalendarDays, CheckCheck, ChevronRight, Gift, Heart, LayoutList, Megaphone, MessageCircle, Settings, ShieldCheck, UserPlus, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "urql";
import { BellArt } from "@/components/app/heart-art";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MarkNotificationReadMutation, NotificationsQuery } from "@/graphql/documents/account";
import { cn, timeAgo } from "@/lib/utils";

type Category = "ALL" | "MATCHES" | "MESSAGES" | "ACTIVITIES" | "GIFTS" | "SYSTEM";

const CATEGORIES: { key: Category; label: string; icon: LucideIcon }[] = [
  { key: "ALL", label: "All", icon: LayoutList },
  { key: "MATCHES", label: "Matches", icon: Heart },
  { key: "MESSAGES", label: "Messages", icon: MessageCircle },
  { key: "ACTIVITIES", label: "Activities", icon: CalendarDays },
  { key: "GIFTS", label: "Gifts", icon: Gift },
  { key: "SYSTEM", label: "System", icon: Megaphone },
];

type Note = { kind: string; title: string; link?: string | null };

/** Sorts a notification into one of the tabs, by its kind and where it leads. */
function categoryOf(n: Note): Exclude<Category, "ALL"> {
  const k = n.kind;
  const link = n.link ?? "";
  if (k.includes("GIFT") || k.includes("SPRAY") || k.startsWith("SOFTCASH") || link.startsWith("/app/gifts") || link.startsWith("/app/softcash")) return "GIFTS";
  if (k.startsWith("ACTIVITY") || k.startsWith("DOUBLE_DATE") || k.includes("COMMUNITY") || link.startsWith("/app/activities") || link.startsWith("/app/double-dates")) return "ACTIVITIES";
  if (k.includes("MESSAGE") || link.startsWith("/app/messages")) return "MESSAGES";
  if (/MATCH|LIKE|CHEMISTRY|STATUS|VOUCH|COMPLIMENT|BLIND|GOLDEN|SPARK/.test(k) || link.startsWith("/app/matches") || link.startsWith("/app/profile") || link.startsWith("/app/chemistry")) return "MATCHES";
  return "SYSTEM";
}

function iconOf(n: Note): LucideIcon {
  const k = n.kind;
  const t = n.title.toLowerCase();
  if (k === "VOUCH" || t.includes("vouched") || t.includes("besties") || t.includes("friends")) return t.includes("new friend") ? UserPlus : Users;
  if (t.includes("badge")) return Award;
  if (k.includes("VERIFICATION")) return ShieldCheck;
  return CATEGORIES.find((c) => c.key === categoryOf(n))!.icon;
}

function actionOf(n: Note): string {
  const link = n.link ?? "";
  if (link.startsWith("/app/profile")) return n.kind.includes("LIKE") ? "View profile" : "See profile";
  if (n.title.toLowerCase().includes("badge")) return "View badge";
  if (link.startsWith("/app/messages")) return n.kind.includes("MATCH") || n.title.toLowerCase().includes("connection") ? "Start chat" : "Open chat";
  if (link.startsWith("/app/matches")) return "View match";
  switch (categoryOf(n)) {
    case "GIFTS":
      return "View gift";
    case "ACTIVITIES":
      return "View activity";
    case "MATCHES":
      return "View match";
    default:
      return "View";
  }
}

function when(iso: string) {
  const t = timeAgo(iso);
  return /^\d+[mhd]$/.test(t) ? `${t} ago` : t;
}

function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

export default function NotificationsPage() {
  const { refresh } = useShell();
  const [after, setAfter] = useState<string | null>(null);
  const [tab, setTab] = useState<Category>("ALL");
  const [{ data, fetching, error }, refetch] = useQuery({ query: NotificationsQuery, variables: { after } });
  const [{ fetching: marking }, markRead] = useMutation(MarkNotificationReadMutation);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const items = data?.notifications.nodes ?? [];
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.key === "ALL" ? items.length : items.filter((n) => categoryOf(n) === c.key).length])) as Record<Category, number>;
  const shown = items.filter((n) => tab === "ALL" || categoryOf(n) === tab);
  const groups = [
    { title: "Today", list: shown.filter((n) => isToday(n.createdAt)) },
    { title: "Earlier", list: shown.filter((n) => !isToday(n.createdAt)) },
  ].filter((g) => g.list.length > 0);

  const open = (n: (typeof items)[number]) => {
    if (!n.readAt) void markRead({ id: n.id }).then(refresh);
  };

  return (
    <div>
      <header className="relative mb-5 sm:mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Notifications</p>
        <h1 className="relative z-10 mt-1 font-display text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">What&apos;s new</h1>
        <p className="relative z-10 mt-2 max-w-[15rem] text-sm text-ink-muted sm:max-w-xl sm:text-base">Your updates, matches, messages and activity alerts, all in one place.</p>
        <BellArt className="absolute right-0 top-0 z-0 h-20 w-auto sm:right-64 sm:-top-6 lg:right-72 sm:h-24 lg:h-28" />
        <div className="relative z-10 mt-4 flex items-center gap-3 sm:absolute sm:bottom-0 sm:right-0 sm:mt-0">
          <Button
            variant="outline"
            className="rounded-full bg-surface/70"
            disabled={marking || items.every((n) => n.readAt)}
            onClick={async () => {
              await markRead({ id: null });
              refetch({ requestPolicy: "network-only" });
              refresh();
            }}
          >
            <CheckCheck /> Mark all as read
          </Button>
          <Link href="/app/settings#notifications" aria-label="Notification settings" className="grid size-11 place-items-center rounded-full border border-ink/15 bg-surface/70 text-ink-muted shadow-soft transition hover:text-ink">
            <Settings className="size-5" />
          </Link>
        </div>
      </header>

      {items.length > 0 ? (
        <div role="group" aria-label="Filter notifications" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 sm:gap-2.5">
          {CATEGORIES.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-label={`${label} (${counts[key]})`}
                onClick={() => setTab(key)}
                className={cn(
                  "flex shrink-0 flex-col items-center justify-center gap-1 rounded-[1.4rem] border text-xs font-semibold transition sm:h-12 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-base xl:px-5",
                  "h-16 w-[4.6rem] sm:w-auto",
                  active ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/12 bg-surface/60 text-ink hover:border-accent-strong/50",
                )}
              >
                <Icon aria-hidden className="size-5 sm:size-5" />
                <span>
                  {label}
                  <span className="hidden sm:inline"> ({counts[key]})</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {fetching && !data ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<Bell />} title="You're all caught up" body="Matches, messages, gifts and activity updates will show up here." />
      ) : groups.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory px-6 py-12 text-center text-ink-muted shadow-soft">Nothing here yet.</div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2 className="mb-2 font-display text-lg font-bold text-ink sm:text-xl">{g.title}</h2>
              <ul className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory shadow-soft">
                {g.list.map((n) => {
                  const Icon = iconOf(n);
                  const admin = n.kind === "ANNOUNCEMENT" || n.kind === "MODERATION_WARNING" || n.kind === "VERIFICATION";
                  return (
                    <li key={n.id}>
                      <div className="relative flex items-center gap-3 px-3 py-3 transition hover:bg-canvas sm:gap-4 sm:px-4">
                        {n.link ? <Link href={n.link} onClick={() => open(n)} aria-label={n.title} className="absolute inset-0" /> : null}
                        <span className={cn("size-2.5 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-unread")} aria-label={n.readAt ? undefined : "Unread"} />
                        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft/70 text-accent-strong sm:size-14">
                          <Icon className="size-5 sm:size-6" strokeWidth={1.8} />
                        </span>
                        <div className="pointer-events-none min-w-0 flex-1 wrap-anywhere">
                          <p className="font-display text-sm font-bold text-ink sm:text-lg">
                            {admin ? <Badge tone="plum" className="mr-2 align-middle">Admin</Badge> : null}
                            {n.title}
                          </p>
                          {n.body ? (
                            <p className="line-clamp-2 text-sm text-ink-muted sm:text-base">
                              {n.kind === "COMPLIMENT" ? <Badge tone="plum" className="mr-2">Anonymous</Badge> : null}
                              {n.body}
                            </p>
                          ) : null}
                        </div>
                        <div className="pointer-events-none flex shrink-0 flex-col items-end gap-2 self-start pt-1 sm:flex-row sm:items-center sm:gap-6 sm:self-center sm:pt-0">
                          <span className="text-xs text-ink-muted sm:text-sm">{when(n.createdAt)}</span>
                          {n.link ? (
                            <>
                              <ChevronRight aria-hidden className="size-5 text-ink-muted sm:hidden" />
                              <span aria-hidden className="hidden min-w-32 rounded-full bg-accent-soft px-5 py-2 text-center text-sm font-semibold text-accent-ink sm:inline-block sm:text-base">{actionOf(n)}</span>
                            </>
                          ) : (
                            <span className="hidden min-w-32 sm:inline-block" />
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {data?.notifications.pageInfo.hasNextPage ? (
        <Button variant="outline" className="mt-4 w-full" onClick={() => setAfter(data.notifications.pageInfo.endCursor ?? null)}>
          Older notifications
        </Button>
      ) : null}
    </div>
  );
}
