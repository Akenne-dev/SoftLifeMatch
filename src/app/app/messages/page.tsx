"use client";

import { CalendarHeart, HeartHandshake, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useQuery, useSubscription } from "urql";
import { PageHeader, VerifiedTick } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ConversationsQuery, MessageReceivedSubscription } from "@/graphql/documents/connect";
import { cn, timeAgo } from "@/lib/utils";

export default function MessagesPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: ConversationsQuery });
  useSubscription({ query: MessageReceivedSubscription, variables: {} }, (_p, e) => {
    refetch({ requestPolicy: "network-only" });
    return e;
  });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const conversations = data?.conversations.nodes ?? [];

  return (
    <div>
      <PageHeader eyebrow="Messages" title="Conversations" description="Only your matches, activity groups you've joined and your communities can message you." />
      {fetching && !data ? (
        <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : conversations.length === 0 ? (
        <EmptyState icon={<MessageCircle />} title="No conversations yet" body="Match with someone or join an activity to start chatting." action={<Button asChild variant="accent"><Link href="/app/discover">Discover people</Link></Button>} />
      ) : (
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory shadow-soft">
          {conversations.map((c) => {
            const other = c.otherProfile;
            const last = c.lastMessage;
            return (
              <li key={c.id}>
                <div className="relative flex items-center gap-4 px-4 py-3.5 transition hover:bg-canvas">
                  <Link href={`/app/messages/${c.id}`} aria-label={`Open chat: ${c.title}`} className="absolute inset-0" />
                  {other ? (
                    <Avatar seed={other.avatarSeed} name={other.displayName} photoUrl={other.photos[0]?.url} size={52} verified={other.isPhotoVerified} href={`/app/profile/${other.id}`} />
                  ) : (
                    <span className="grid size-[52px] place-items-center rounded-full bg-accent-soft text-accent-ink">{c.kind === "DOUBLE_DATE" ? <HeartHandshake /> : <CalendarHeart />}</span>
                  )}
                  <div className="pointer-events-none min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      {other ? (
                        <Link href={`/app/profile/${other.id}`} className={cn("pointer-events-auto relative z-10 truncate font-display font-bold hover:underline", c.unreadCount ? "text-ink" : "text-ink/85")}>{c.title}</Link>
                      ) : (
                        <span className={cn("truncate font-display font-bold", c.unreadCount ? "text-ink" : "text-ink/85")}>{c.title}</span>
                      )}
                      <VerifiedTick verified={other?.isPhotoVerified} className="-ml-1" />
                      {c.kind === "COMMUNITY" ? <Badge tone="mint">Community</Badge> : c.kind === "ACTIVITY" ? <Badge tone="mint">Activity group</Badge> : c.kind === "DOUBLE_DATE" ? <Badge tone="accent">Double date</Badge> : c.matchMode ? <Badge tone={c.matchMode === "DATING" ? "coral" : "lavender"}>{c.matchMode === "DATING" ? "Dating" : "Friends"}</Badge> : null}
                      {c.closed ? <Badge>Closed</Badge> : null}
                    </p>
                    <p className={cn("truncate text-sm", c.unreadCount ? "font-semibold text-ink" : "text-ink-muted")}>
                      {last ? `${last.isMine ? "You: " : ""}${last.deleted ? "Message deleted" : last.body ?? (last.kind === "GIFT" ? "Sent a gift" : last.kind === "IMAGE" ? "Photo" : "")}` : "No messages yet. Say hi!"}
                    </p>
                  </div>
                  <div className="pointer-events-none flex flex-col items-end gap-1">
                    <span className="text-xs text-ink-muted">{timeAgo(c.updatedAt)}</span>
                    {c.unreadCount ? <span className="grid min-w-5 place-items-center rounded-full bg-unread px-1.5 text-[11px] font-bold text-white">{c.unreadCount}</span> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
