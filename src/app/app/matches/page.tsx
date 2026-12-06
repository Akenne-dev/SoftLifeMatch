"use client";

import { Heart, MessageCircle, Users, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { IntentionBadges, PageHeader, TrustBadges, VerifiedTick } from "@/components/app/common";
import { ConnectionBadge } from "@/components/app/connection-status";
import { MatchCelebration } from "@/components/app/match-celebration";
import { Button } from "@/components/ui/button";
import { Avatar, ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MatchesQuery, PassProfileMutation, SendLikeMutation, UndoLikeMutation } from "@/graphql/documents/connect";
import { RELATIONSHIP_STATUS_LABEL } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

function MatchesContent() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "likes" ? "likes" : "matches");
  const [filter, setFilter] = useState<"ALL" | "DATING" | "FRIENDSHIP">("ALL");
  const [{ data, fetching, error }, refetch] = useQuery({ query: MatchesQuery });
  const [likeState, like] = useMutation(SendLikeMutation);
  const [, pass] = useMutation(PassProfileMutation);
  const [, undo] = useMutation(UndoLikeMutation);
  const [celebrate, setCelebrate] = useState<Parameters<typeof MatchCelebration>[0]["match"]>(null);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const everyMatch = data?.myMatches.nodes ?? [];
  const matches = everyMatch.filter((m) => filter === "ALL" || m.mode === filter);
  const counts = { ALL: everyMatch.length, DATING: everyMatch.filter((m) => m.mode === "DATING").length, FRIENDSHIP: everyMatch.filter((m) => m.mode === "FRIENDSHIP").length };
  const received = data?.received.nodes ?? [];
  const sent = data?.sent.nodes ?? [];

  return (
    <>
      <PageHeader eyebrow="Connections" title="Matches & likes" description="Seeing who likes you is always free. Matches open a private chat; you can undate or unfriend anytime." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="matches">Matches {data ? `(${data.myMatches.nodes.length})` : ""}</TabsTrigger>
          <TabsTrigger value="likes">Likes you {received.length ? `(${received.length})` : ""}</TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="matches" className="mt-5">
          <div className="mb-4 flex gap-2">
            {(["ALL", "DATING", "FRIENDSHIP"] as const).map((f) => (
              <Button key={f} size="sm" variant={filter === f ? "primary" : "outline"} onClick={() => setFilter(f)}>
                {f === "ALL" ? "All" : f === "DATING" ? "Dating" : "Friends"}
                {data ? (
                  <span className={`ml-1.5 grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-bold leading-5 ${filter === f ? "bg-white/25 text-white" : "bg-ink/10 text-ink"}`}>{counts[f]}</span>
                ) : null}
              </Button>
            ))}
          </div>
          {fetching && !data ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : matches.length === 0 ? (
            <EmptyState icon={<Heart />} title="No matches yet" body="When you and someone both say yes, they'll appear here." action={<Button asChild variant="accent"><Link href="/app/discover">Discover people</Link></Button>} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {matches.map((m) => (
                <li key={m.id}>
                  <div className="relative flex items-center gap-4 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft transition hover:shadow-lift" data-mode={m.mode}>
                    <Link href={`/app/matches/${m.id}`} aria-label={`Open your connection with ${m.otherProfile?.displayName ?? "them"}`} className="absolute inset-0 rounded-[var(--radius-card)]" />
                    <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={56} verified={m.otherProfile?.isPhotoVerified} href={m.otherProfile ? `/app/profile/${m.otherProfile.id}` : undefined} />
                    <div className="pointer-events-none min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-display font-bold text-ink">
                        {m.otherProfile ? <Link href={`/app/profile/${m.otherProfile.id}`} className="pointer-events-auto relative z-10 hover:underline">{m.otherProfile.displayName}</Link> : null}
                        <VerifiedTick verified={m.otherProfile?.isPhotoVerified} className="-ml-1" />
                        <ConnectionBadge mode={m.mode} />
                      </p>
                      <p className="truncate text-sm text-ink-muted">{m.lastMessage ? `${m.lastMessage.isMine ? "You: " : ""}${m.lastMessage.body ?? (m.lastMessage.kind === "GIFT" ? "Sent a gift" : "…")}` : "Say hi!"}</p>
                      {m.journey && !m.journey.hiddenByMe ? (
                        <p className="mt-0.5 text-xs font-semibold text-accent-ink">
                          Stage {m.journey.stage}
                          {m.journey.relationshipStatus !== "NONE" ? ` · ${RELATIONSHIP_STATUS_LABEL[m.journey.relationshipStatus]}` : ""}
                        </p>
                      ) : null}
                    </div>
                    {m.unreadCount ? <span className="grid min-w-6 place-items-center rounded-full bg-unread px-1.5 text-xs font-bold text-white">{m.unreadCount}</span> : <MessageCircle className="pointer-events-none size-5 text-ink-muted" />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="likes" className="mt-5">
          {received.length === 0 ? (
            <EmptyState icon={<Users />} title="No new likes yet" body="Complete your profile and answer today's Vibe Check: people notice." />
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {received.map((l) =>
                l.profile ? (
                  <li key={l.id}>
                    <Card className="overflow-hidden" data-mode={l.mode}>
                      <Link href={`/app/profile/${l.profile.id}`}>
                        <ProfileArt seed={l.profile.avatarSeed} name={l.profile.displayName} photoUrl={l.profile.photos[0]?.url} className="aspect-[4/5] w-full text-4xl" rounded="rounded-none" />
                      </Link>
                      <div className="space-y-2 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-lg font-bold text-ink">
                            {l.profile.displayName}
                            {l.profile.age ? `, ${l.profile.age}` : ""} <VerifiedTick verified={l.profile.isPhotoVerified} />
                          </p>
                          <Badge tone={l.mode === "DATING" ? "coral" : "lavender"}>{l.mode === "DATING" ? "Interested in dating" : "Wants to be friends"}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <TrustBadges verified={l.profile.isPhotoVerified} />
                        </div>
                        <IntentionBadges intentions={l.profile.intentions} />
                        {l.comment ? <p className="rounded-xl bg-canvas p-3 text-sm text-ink wrap-anywhere">“{l.comment}”</p> : null}
                        <p className="text-xs text-ink-muted">{timeAgo(l.createdAt)} ago</p>
                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="outline"
                            size="icon"
                            aria-label={`Pass on ${l.profile.displayName}`}
                            onClick={async () => {
                              await pass({ profileId: l.profile!.id, mode: l.mode });
                              refetch({ requestPolicy: "network-only" });
                            }}
                          >
                            <X />
                          </Button>
                          <Button
                            variant="accent"
                            className="flex-1"
                            disabled={likeState.fetching}
                            onClick={async () => {
                              const res = await like({ input: { profileId: l.profile!.id, mode: l.mode } });
                              if (res.error) return toast.error(errorMessage(res.error));
                              const r = res.data!.sendLike;
                              if (r.match) setCelebrate({ id: r.match.id, mode: r.match.mode, conversationId: r.match.conversationId, name: l.profile!.displayName, seed: l.profile!.avatarSeed, photoUrl: l.profile!.photos[0]?.url });
                              refetch({ requestPolicy: "network-only" });
                            }}
                          >
                            {l.mode === "DATING" ? <Heart /> : <Users />} {l.mode === "DATING" ? "Like back" : "Accept"}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="sent" className="mt-5">
          {sent.length === 0 ? (
            <EmptyState icon={<Heart />} title="No pending likes" body="Likes you send appear here until they're returned." />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sent.map((l) =>
                l.profile ? (
                  <li key={l.id} className="flex items-center gap-3 rounded-2xl theme-ivory p-3 shadow-soft">
                    <Avatar seed={l.profile.avatarSeed} name={l.profile.displayName} photoUrl={l.profile.photos[0]?.url} size={44} href={`/app/profile/${l.profile.id}`} />
                    <Link href={`/app/profile/${l.profile.id}`} className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{l.profile.displayName} <VerifiedTick verified={l.profile.isPhotoVerified} /></p>
                      <p className="text-xs text-ink-muted">
                        {l.mode === "DATING" ? "Interest" : "Friend request"} sent {timeAgo(l.createdAt)} ago
                      </p>
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        const res = await undo({ profileId: l.profile!.id, mode: l.mode });
                        if (res.error) toast.error(errorMessage(res.error));
                        else refetch({ requestPolicy: "network-only" });
                      }}
                    >
                      Undo
                    </Button>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </TabsContent>
      </Tabs>
      <MatchCelebration match={celebrate} onClose={() => setCelebrate(null)} />
    </>
  );
}

export default function MatchesPage() {
  return (
    <Suspense>
      <MatchesContent />
    </Suspense>
  );
}
