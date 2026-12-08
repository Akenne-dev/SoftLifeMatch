"use client";

import { CalendarDays, ChevronRight, Gift, Heart, HeartHandshake, Info, MessageCircle, Search, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useSubscription } from "urql";
import { VerifiedTick } from "@/components/app/common";
import { HeartArt } from "@/components/app/heart-art";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ConversationsQuery, MessageReceivedSubscription } from "@/graphql/documents/connect";
import { cn, timeAgo } from "@/lib/utils";

type Filter = "ALL" | "UNREAD" | "DATING" | "FRIENDS" | "GROUPS";
const GROUP_KINDS = new Set(["ACTIVITY", "COMMUNITY", "DOUBLE_DATE"]);

export default function MessagesPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: ConversationsQuery });
  useSubscription({ query: MessageReceivedSubscription, variables: {} }, (_p, e) => {
    refetch({ requestPolicy: "network-only" });
    return e;
  });
  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const conversations = data?.conversations.nodes ?? [];
  type Conversation = (typeof conversations)[number];

  const preview = (c: Conversation) => {
    const last = c.lastMessage;
    if (!last) return "No messages yet. Say hi!";
    const text = last.deleted ? "Message deleted" : last.body ?? (last.kind === "GIFT" ? "Sent a gift" : last.kind === "IMAGE" ? "Photo" : "");
    return `${last.isMine ? "You: " : ""}${text}`;
  };
  const matchesFilter = (c: Conversation, f: Filter) =>
    f === "ALL" ||
    (f === "UNREAD" && c.unreadCount > 0) ||
    (f === "DATING" && c.matchMode === "DATING") ||
    (f === "FRIENDS" && c.matchMode === "FRIENDSHIP") ||
    (f === "GROUPS" && GROUP_KINDS.has(c.kind));
  const needle = search.trim().toLowerCase();
  const shown = conversations.filter((c) => matchesFilter(c, filter) && (!needle || c.title.toLowerCase().includes(needle) || preview(c).toLowerCase().includes(needle)));
  const hasDating = conversations.some((c) => c.matchMode === "DATING");

  const pills: { key: Filter; label: string; short?: string; icon?: typeof Users }[] = [
    { key: "ALL", label: "All" },
    { key: "UNREAD", label: "Unread" },
    ...(hasDating ? [{ key: "DATING" as const, label: "Dating" }] : []),
    { key: "FRIENDS", label: "Friends" },
    { key: "GROUPS", label: "Activity groups", short: "Groups", icon: Users },
  ];

  return (
    <div>
      <header className="relative mb-5 sm:mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Messages</p>
        <h1 className="relative z-10 mt-1 font-display text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">Conversations</h1>
        <p className="relative z-10 mt-2 max-w-sm text-sm text-ink-muted sm:max-w-2xl sm:text-base">Only your matches, activity groups you&apos;ve joined and your communities can message you.</p>
        <HeartArt className="absolute -top-4 right-2 z-0 hidden h-28 w-auto sm:block lg:right-16 lg:h-36" />
      </header>

      {conversations.length > 0 ? (
        <div className="mb-4 flex flex-col gap-3 sm:mb-5 lg:flex-row lg:items-center lg:gap-5">
          <label className="relative block lg:w-[23rem] lg:shrink-0">
            <span className="sr-only">Search conversations</span>
            <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations"
              className="h-11 w-full rounded-full border border-ink/15 bg-surface/70 pl-12 pr-4 text-sm text-ink shadow-soft outline-none transition placeholder:text-ink-muted focus:border-accent-strong sm:h-12 sm:text-base"
            />
          </label>
          <span aria-hidden className="hidden h-10 w-px bg-ink/15 lg:block" />
          <div role="group" aria-label="Filter conversations" className="flex min-w-0 gap-2 overflow-x-auto pb-1 sm:gap-3 lg:pb-0">
            {pills.map((p) => {
              const Icon = p.icon;
              const active = filter === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(p.key)}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition sm:h-12 sm:px-6 sm:text-base",
                    active ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/15 bg-surface/60 text-ink hover:border-accent-strong/50",
                  )}
                >
                  {Icon ? <Icon aria-hidden className="size-4 sm:hidden" /> : null}
                  {p.short ? (
                    <>
                      <span className="sm:hidden">{p.short}</span>
                      <span className="hidden sm:inline">{p.label}</span>
                    </>
                  ) : (
                    p.label
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {fetching && !data ? (
        <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : conversations.length === 0 ? (
        <EmptyState icon={<MessageCircle />} title="No conversations yet" body="Match with someone or join an activity to start chatting." action={<Button asChild variant="accent"><Link href="/app/discover">Discover people</Link></Button>} />
      ) : shown.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory px-6 py-12 text-center text-ink-muted shadow-soft">
          {needle ? `No conversations match “${search.trim()}”.` : filter === "UNREAD" ? "You're all caught up. No unread messages." : "No conversations here yet."}
        </div>
      ) : (
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory shadow-soft">
          {shown.map((c) => {
            const other = c.otherProfile;
            const last = c.lastMessage;
            const giftFromThem = last && !last.deleted && !last.isMine && last.kind === "GIFT";
            return (
              <li key={c.id}>
                <div className="relative flex items-center gap-3 px-3 py-3.5 transition hover:bg-canvas sm:gap-5 sm:px-7 sm:py-4">
                  <Link href={`/app/messages/${c.id}`} aria-label={`Open chat: ${c.title}`} className="absolute inset-0" />
                  <span className="sm:hidden">
                    <ConversationPicture c={c} size={64} />
                  </span>
                  <span className="hidden sm:block">
                    <ConversationPicture c={c} size={86} />
                  </span>
                  <div className="pointer-events-none min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {other ? (
                        <Link href={`/app/profile/${other.id}`} className="pointer-events-auto relative z-10 truncate font-display text-base font-bold text-accent-ink hover:underline sm:text-2xl">{c.title}</Link>
                      ) : (
                        <span className="truncate font-display text-base font-bold text-accent-ink sm:text-2xl">{c.title}</span>
                      )}
                      <VerifiedTick verified={other?.isPhotoVerified} className="-ml-1 sm:[&_svg]:size-5" />
                      <KindBadge c={c} />
                      {c.closed ? <Badge>Closed</Badge> : null}
                    </p>
                    <p className={cn("mt-0.5 flex min-w-0 items-center gap-1.5 text-sm sm:mt-1 sm:text-lg", c.unreadCount ? "text-ink" : "text-ink-muted")}>
                      {giftFromThem ? <Gift aria-hidden className="size-4 shrink-0 text-accent-strong sm:size-5" /> : null}
                      <span className="line-clamp-2 sm:truncate">{preview(c)}</span>
                    </p>
                  </div>
                  <div className="pointer-events-none flex shrink-0 flex-col items-end gap-1.5 self-start pt-1 sm:self-center sm:pt-0">
                    <span className="text-xs text-ink-muted sm:text-base">{timeAgo(c.updatedAt)}</span>
                    {c.unreadCount ? (
                      <span aria-label={`${c.unreadCount} unread`} className="grid h-6 min-w-6 place-items-center rounded-full bg-unread px-1.5 text-xs font-bold text-white sm:h-7 sm:min-w-7 sm:text-sm">{c.unreadCount}</span>
                    ) : null}
                  </div>
                  <span aria-hidden className="pointer-events-none hidden size-9 shrink-0 place-items-center rounded-full bg-canvas text-ink-muted shadow-soft sm:grid">
                    <ChevronRight className="size-5" />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {conversations.length > 0 ? (
        <p className="mt-4 flex items-start gap-3 rounded-2xl bg-accent-soft/50 px-4 py-3 text-xs text-ink-muted sm:items-center sm:rounded-full sm:px-6 sm:text-sm">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0 sm:mt-0" />
          Your conversations are private and secure. Only people you&apos;re matched with, in activity groups or communities can message you.
        </p>
      ) : null}
    </div>
  );
}

type ConversationNode = {
  kind: string;
  title: string;
  imageUrl?: string | null;
  matchMode?: string | null;
  otherProfile?: { id: string; avatarSeed: string; displayName: string; isPhotoVerified: boolean; photos: { url: string | null }[] } | null;
};

function ConversationPicture({ c, size }: { c: ConversationNode; size: number }) {
  const other = c.otherProfile;
  if (other) return <Avatar seed={other.avatarSeed} name={other.displayName} photoUrl={other.photos[0]?.url} size={size} href={`/app/profile/${other.id}`} />;
  if (c.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={c.imageUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    );
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink [&_svg]:size-1/3" style={{ width: size, height: size }}>
      {c.kind === "DOUBLE_DATE" ? <HeartHandshake /> : c.kind === "COMMUNITY" ? <Users /> : <CalendarDays />}
    </span>
  );
}

function KindBadge({ c }: { c: ConversationNode }) {
  const cls = "gap-1 sm:px-3 sm:py-1 sm:text-sm sm:[&_svg]:size-4";
  if (c.kind === "COMMUNITY") return <Badge tone="mint" className={cls}><Users aria-hidden /> Community</Badge>;
  if (c.kind === "ACTIVITY") return <Badge tone="mint" className={cls}><CalendarDays aria-hidden /> Activity group</Badge>;
  if (c.kind === "DOUBLE_DATE") return <Badge tone="accent" className={cls}><HeartHandshake aria-hidden /> Double date</Badge>;
  if (c.kind === "CHEMISTRY" && !c.matchMode) return <Badge tone="accent" className={cls}><Sparkles aria-hidden /> Chemistry</Badge>;
  if (c.matchMode === "DATING") return <Badge tone="coral" className={cls}><Heart aria-hidden className="fill-current" /> Dating</Badge>;
  if (c.matchMode) return <Badge tone="mint" className={cls}><Users aria-hidden /> Friends</Badge>;
  return null;
}
