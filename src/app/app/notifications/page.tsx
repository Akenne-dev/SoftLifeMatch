"use client";

import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MarkNotificationReadMutation, NotificationsQuery } from "@/graphql/documents/account";
import { cn, timeAgo } from "@/lib/utils";

export default function NotificationsPage() {
  const { refresh } = useShell();
  const [after, setAfter] = useState<string | null>(null);
  const [{ data, fetching, error }, refetch] = useQuery({ query: NotificationsQuery, variables: { after } });
  const [, markRead] = useMutation(MarkNotificationReadMutation);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const items = data?.notifications.nodes ?? [];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow="Notifications"
        title="What's new"
        actions={
          <Button
            variant="outline"
            onClick={async () => {
              await markRead({ id: null });
              refetch({ requestPolicy: "network-only" });
              refresh();
            }}
          >
            <CheckCheck /> Mark all read
          </Button>
        }
      />
      {fetching && !data ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<Bell />} title="You're all caught up" body="Matches, messages, gifts and activity updates will show up here." />
      ) : (
        <ul className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory shadow-soft">
          {items.map((n) => {
            const content = (
              <div className={cn("flex gap-3 px-4 py-3.5", !n.readAt && "bg-accent-soft/40")}>
                <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-unread")} aria-hidden />
                <div className="min-w-0 flex-1 wrap-anywhere">
                  <p className="font-semibold text-ink">
                    {n.kind === "ANNOUNCEMENT" || n.kind === "MODERATION_WARNING" || n.kind === "VERIFICATION" ? (
                      <Badge tone="plum" className="mr-2">
                        Admin
                      </Badge>
                    ) : null}
                    {n.title}
                  </p>
                  {n.body ? (
                    <p className="text-sm text-ink-muted">
                      {n.kind === "COMPLIMENT" ? (
                        <Badge tone="plum" className="mr-2">
                          Anonymous
                        </Badge>
                      ) : null}
                      {n.body}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs text-ink-muted">{timeAgo(n.createdAt)}</span>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link
                    href={n.link}
                    onClick={() => {
                      if (!n.readAt) void markRead({ id: n.id }).then(refresh);
                    }}
                    className="block transition hover:bg-canvas"
                  >
                    {content}
                  </Link>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ul>
      )}
      {data?.notifications.pageInfo.hasNextPage ? (
        <Button variant="outline" className="mt-4 w-full" onClick={() => setAfter(data.notifications.pageInfo.endCursor ?? null)}>
          Older notifications
        </Button>
      ) : null}
    </div>
  );
}
