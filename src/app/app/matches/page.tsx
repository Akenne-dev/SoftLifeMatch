"use client";

import { Gift, Heart, MessageCircle, Users, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { IntentionBadges, TrustBadges, VerifiedTick } from "@/components/app/common";
import { ConnectionBadge } from "@/components/app/connection-status";
import { HeartArt } from "@/components/app/heart-art";
import { MatchCelebration } from "@/components/app/match-celebration";
import { Button } from "@/components/ui/button";
import { Avatar, ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MatchesQuery, PassProfileMutation, SendLikeMutation, UndoLikeMutation } from "@/graphql/documents/connect";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/utils";

/** The six real journey stages, in order (mirrors the server's journey definition). */
const JOURNEY = [
  { title: "The Spark", short: "A mutual yes" },
  { title: "Breaking the Ice", short: "First messages" },
  { title: "Getting Comfortable", short: "Shared interests" },
  { title: "Growing Closer", short: "Things done together" },
  { title: "Real Connection", short: "Plans to meet" },
  { title: "Something Special", short: "Chosen together" },
];

function StageDots({ stage }: { stage: number }) {
  return (
    <span aria-hidden className="flex items-center gap-1.5">
      {JOURNEY.map((_, i) => (
        <span key={i} className={cn("size-2.5 rounded-full", i < stage ? "bg-accent-strong" : "bg-ink/15")} />
      ))}
    </span>
  );
}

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
  // People who wrote a note (a request to chat) come first, then plain likes.
  const received = [...(data?.received.nodes ?? [])].sort((a, b) => Number(Boolean(b.comment)) - Number(Boolean(a.comment)));
  const withNotes = received.filter((l) => l.comment).length;
  const sent = data?.sent.nodes ?? [];

  return (
    <>
      <header className="relative mb-5 sm:mb-6">
        <p className="page-eyebrow">Connections</p>
        <h1 className="page-title relative z-10 mt-1">Matches &amp; likes</h1>
        <p className="mt-2 max-w-[17rem] text-sm text-ink-muted sm:max-w-xl sm:text-base lg:max-w-2xl">Seeing who likes you is always free. Matches open a private chat; you can unmatch or unfriend anytime.</p>
        <HeartArt className="absolute -top-2 right-0 z-0 h-14 w-auto sm:h-20 lg:right-6 lg:top-0 lg:h-24" />
      </header>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="matches" className="flex-1 sm:flex-none sm:px-8 sm:py-3 sm:text-lg">Matches {data ? `(${data.myMatches.nodes.length})` : ""}</TabsTrigger>
          <TabsTrigger value="likes" className="flex-1 sm:flex-none sm:px-8 sm:py-3 sm:text-lg">Likes you {received.length ? `(${received.length})` : ""}</TabsTrigger>
          <TabsTrigger value="sent" className="flex-1 sm:flex-none sm:px-8 sm:py-3 sm:text-lg">Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="matches" className="mt-5">
          <div className="mb-5 flex gap-1.5 sm:gap-3">
            {(["ALL", "DATING", "FRIENDSHIP"] as const).map((f) => (
              <Button key={f} variant={filter === f ? "primary" : "outline"} className="h-11 min-w-0 rounded-full px-3.5 sm:h-12 sm:px-6 sm:text-base" onClick={() => setFilter(f)}>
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
            <ul className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-2">
              {matches.map((m) => {
                const stage = m.journey && !m.journey.hiddenByMe ? m.journey.stage : null;
                const gift = m.lastMessage?.kind === "GIFT";
                const text = m.lastMessage ? `${m.lastMessage.isMine ? "You: " : ""}${m.lastMessage.body ?? (gift ? "Sent a gift" : "…")}` : "Say hi!";
                return (
                  <li key={m.id} className="min-w-0">
                    <div className="relative flex items-center gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft transition hover:shadow-lift sm:gap-5 sm:p-5" data-mode={m.mode}>
                      <Link href={`/app/matches/${m.id}`} aria-label={`Open your connection with ${m.otherProfile?.displayName ?? "them"}`} className="absolute inset-0 rounded-[var(--radius-card)]" />
                      <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={72} className="shrink-0 sm:hidden" href={m.otherProfile ? `/app/profile/${m.otherProfile.id}` : undefined} />
                      <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={92} className="hidden shrink-0 sm:block" href={m.otherProfile ? `/app/profile/${m.otherProfile.id}` : undefined} />
                      <div className="pointer-events-none min-w-0 flex-1 self-stretch py-0.5">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-lg font-extrabold text-ink sm:text-xl">
                          {m.otherProfile ? <Link href={`/app/profile/${m.otherProfile.id}`} className="pointer-events-auto relative z-10 hover:underline">{m.otherProfile.displayName}</Link> : null}
                          <VerifiedTick verified={m.otherProfile?.isPhotoVerified} className="-ml-1" />
                          <ConnectionBadge mode={m.mode} className="font-sans" />
                        </p>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-ink-muted sm:text-base">
                          {gift ? <Gift className="size-4 shrink-0" /> : null}
                          <span className="truncate">{text}</span>
                        </p>
                        {stage ? (
                          <div className="mt-2 space-y-1.5">
                            <StageDots stage={stage} />
                            <p className="text-xs font-semibold text-ink sm:text-sm">
                              <span className="hidden sm:inline">{JOURNEY[stage - 1]?.title} · </span>Stage {stage}
                            </p>
                          </div>
                        ) : null}
                      </div>
                      <div className="pointer-events-none flex shrink-0 flex-col items-end justify-between self-stretch">
                        {m.unreadCount ? <span className="grid min-w-7 place-items-center rounded-full bg-unread px-1.5 text-sm font-bold leading-7 text-white">{m.unreadCount}</span> : <span className="size-7" />}
                        <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent-ink sm:size-14">
                          <MessageCircle className="size-5 sm:size-6" />
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {matches.length ? (
            <section aria-label="Your connection journey" className="mt-6 hidden items-center gap-6 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft lg:flex">
              <div className="flex w-64 shrink-0 items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
                  <Heart className="size-7" />
                </span>
                <div>
                  <p className="font-display text-lg font-extrabold text-ink">Your connection journey</p>
                  <p className="text-sm text-ink-muted">Build a genuine connection at your own pace.</p>
                </div>
              </div>
              <ol className="relative flex flex-1 justify-between border-l border-ink/12 pl-6">
                <span aria-hidden className="absolute left-10 right-10 top-[7px] h-px bg-ink/15" />
                {JOURNEY.map((j, i) => {
                  const reached = everyMatch.some((m) => m.journey && !m.journey.hiddenByMe && m.journey.stage > i);
                  return (
                    <li key={j.title} className="relative flex flex-1 flex-col items-center text-center">
                      <span className={cn("relative z-10 size-3.5 rounded-full", reached ? "bg-accent-strong" : "bg-ink/20")} />
                      <span className="mt-3 text-sm font-semibold text-ink">Stage {i + 1}</span>
                      <span className="text-xs text-ink-muted">{j.title}</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}
        </TabsContent>

        <TabsContent value="likes" className="mt-5">
          {received.length === 0 ? (
            <EmptyState icon={<Users />} title="No new likes yet" body="Complete your profile and answer today's Vibe Check: people notice." />
          ) : (
            <>
            {withNotes ? <p className="mb-3 rounded-2xl bg-accent-soft/60 px-4 py-2.5 text-sm text-ink">{withNotes === 1 ? "1 person wrote you a note." : `${withNotes} people wrote you a note.`} Accept to start chatting, or decline.</p> : null}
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
                        {l.comment ? (
                          <div className="rounded-2xl border border-accent-strong/25 bg-accent-soft/50 p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-accent-ink">Their note to you</p>
                            <p className="mt-1 text-sm text-ink wrap-anywhere">“{l.comment}”</p>
                          </div>
                        ) : null}
                        <p className="text-xs text-ink-muted">{timeAgo(l.createdAt)} ago</p>
                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="outline"
                            aria-label={`Pass on ${l.profile.displayName}`}
                            onClick={async () => {
                              await pass({ profileId: l.profile!.id, mode: l.mode });
                              refetch({ requestPolicy: "network-only" });
                            }}
                          >
                            <X /> Decline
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
                            {l.mode === "DATING" ? <Heart /> : <Users />} {l.comment ? "Accept" : l.mode === "DATING" ? "Like back" : "Accept"}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                ) : null,
              )}
            </ul>
            </>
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
