"use client";

import { Activity, ArrowRight, CalendarClock, CalendarHeart, Compass, Gift, Heart, Loader2, MapPin, MessageCircle, Plus, SlidersHorizontal, Sparkles, Star, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { ProfileNext } from "@/components/app/profile-next";
import { PushPrompt } from "@/components/app/push-settings";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { IntentionBadges, SectionTitle, VerifiedTick } from "@/components/app/common";
import { GetVerifiedCard } from "@/components/app/get-verified";
import { GoldenHour } from "@/components/app/golden-hour";
import { MoodPicker } from "@/components/app/mood-picker";
import { OwambeBanner } from "@/components/app/owambe-banner";
import { useShell } from "@/components/app/shell";
import { StreakPill, VibeQuestionCard } from "@/components/app/vibe-widget";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Avatar, ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Progress, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { HomeQuery } from "@/graphql/documents/account";
import { DiscoverQuery } from "@/graphql/documents/connect";
import { ReorderProfilePhotosMutation, UploadProfilePhotoMutation } from "@/graphql/documents/engage";
import { uploadFile } from "@/lib/upload";
import { WeeklyWrappedQuery } from "@/graphql/documents/extras";
import { frameClass } from "@/lib/softcash";
import { cn, formatDateTime, msUntil, timeAgo } from "@/lib/utils";

/** "Starting now", "in 2 hours", "tomorrow", "in 3 days": how soon a plan starts. */
function startsIn(startsAt: string): string {
  const ms = msUntil(startsAt);
  if (ms <= 0) return "Happening now";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `In ${Math.max(1, minutes)} min`;
  const hours = Math.round(ms / 3_600_000);
  if (hours < 24) return `In ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(ms / 86_400_000);
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

/** One question at a time on a phone (swipe, with dots); three across on a bigger screen. */
/** On phones the questions swipe sideways. It opens on the first unanswered one and moves on after each answer. */
function VibeCarousel({ count, startAt, advance, children }: { count: number; startAt: number; advance: number; children: ReactNode }) {
  const [at, setAt] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return; // desktop grid: nothing to scroll
    const target = opened.current ? advance : startAt;
    const smooth = opened.current;
    opened.current = true;
    if (target < 0 || target >= count) return;
    const t = window.setTimeout(() => el.scrollTo({ left: target * el.clientWidth, behavior: smooth ? "smooth" : "auto" }), smooth ? 650 : 0);
    return () => window.clearTimeout(t);
  }, [advance, startAt, count]);
  return (
    <>
      <div
        ref={ref}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scrollbar-none md:grid md:grid-cols-3 md:overflow-visible [&>*]:min-w-full [&>*]:snap-center md:[&>*]:min-w-0"
      >
        {children}
      </div>
      {count > 1 ? (
        <div className="mt-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cn("size-1.5 rounded-full", i === at ? "bg-accent-strong" : "bg-ink/20")} />
          ))}
        </div>
      ) : null}
    </>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { mode } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: HomeQuery });
  const [{ data: discover }] = useQuery({ query: DiscoverQuery, variables: { mode: "COMBINED", limit: 3 }, requestPolicy: "cache-and-network" });
  const [{ data: week }] = useQuery({ query: WeeklyWrappedQuery, requestPolicy: "cache-and-network" });
  const client = useClient();
  const [, uploadPhoto] = useMutation(UploadProfilePhotoMutation);
  const [, reorderPhotos] = useMutation(ReorderProfilePhotosMutation);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [vibeNext, setVibeNext] = useState(-1);
  const photoInput = useRef<HTMLInputElement>(null);

  /** Adds a photo straight from Home and makes it the profile picture. */
  async function addPhoto(file?: File) {
    if (!file) return;
    setAddingPhoto(true);
    try {
      const touches = { additionalTypenames: ["Profile", "Viewer", "Photo"] };
      const token = await uploadFile(client, file, "PROFILE_PHOTO");
      const res = await uploadPhoto({ uploadToken: token }, touches);
      if (res.error) throw new Error(errorMessage(res.error));
      const existing = data?.me?.profile?.photos.map((x) => x.id) ?? [];
      const created = res.data!.uploadProfilePhoto.id;
      if (existing.length) await reorderPhotos({ photoIds: [created, ...existing] }, touches);
      toast.success("Profile picture saved");
      refetch({ requestPolicy: "network-only" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAddingPhoto(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  }

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />;
  if (!data)
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-28 lg:col-span-3" />
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    );

  const me = data.me!;
  const vibe = data.dailyVibeCheck;
  const matches = data.myMatches.nodes;
  const newestMatches = matches.slice(0, 6);
  // Plans the member is hosting or has been accepted into, soonest first.
  const comingUp = data.myActivities
    .filter((a) => (a.isHost || a.isParticipant) && (a.status === "OPEN" || a.status === "FULL") && msUntil(a.endsAt ?? new Date(a.startsAt).getTime() + 3 * 3_600_000) > 0)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 2);
  const w = week?.weeklyWrapped;
  const goals = [
    { text: "Send 10 messages", done: Math.min(w?.messagesSent ?? 0, 10), of: 10, href: "/app/messages" },
    { text: "Make a new connection", done: Math.min(w?.matchesMade ?? 0, 1), of: 1, href: "/app/discover" },
    { text: "Dash someone SoftCash", done: (w?.dashedOut ?? 0) > 0 ? 1 : 0, of: 1, href: "/app/softcash" },
    { text: "Answer the Daily Vibe Check", done: Math.min(w?.vibeAnswers ?? 0, 3), of: 3, href: "#vibe-title" },
  ];
  const modeLabel = mode === "DATING" ? "Dating mode" : mode === "FRIENDSHIP" ? "Friendship mode" : "Both modes";
  const daily = data.dailyConnection;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <div className="relative shrink-0">
          <Link href="/app/profile" aria-label="Your profile" className="block rounded-full">
            <Avatar seed={me.profile?.avatarSeed ?? me.id} name={me.profile?.displayName ?? "You"} photoUrl={me.profile?.photos[0]?.url} size={64} className="rounded-full ring-4 ring-surface" />
          </Link>
          <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void addPhoto(e.target.files?.[0])} />
          <button
            type="button"
            aria-label={me.profile?.photos[0] ? "Add a new profile photo" : "Add your profile photo"}
            disabled={addingPhoto}
            onClick={() => photoInput.current?.click()}
            className="absolute -bottom-1 -right-1 z-10 grid size-6 place-items-center rounded-full bg-accent-strong text-white ring-2 ring-surface transition hover:scale-110 disabled:opacity-70"
          >
            {addingPhoto ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          </button>
        </div>
        <div className="min-w-0 flex-1 basis-44">
          <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {greeting()}, {me.profile?.displayName} <VerifiedTick verified={me.profile?.isPhotoVerified} />
          </h1>
          <p className="text-ink-muted">
            {data.unreadCounts.messages ? `${data.unreadCounts.messages} unread ${data.unreadCounts.messages === 1 ? "message" : "messages"}` : "Ready to discover, connect and make plans today?"}
            {data.unreadCounts.likes ? ` · ${data.unreadCounts.likes} ${data.unreadCounts.likes === 1 ? "person likes" : "people like"} you` : ""} · {modeLabel}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {data.unreadCounts.likes ? (
            <Button asChild variant="light" size="sm" className="w-full sm:w-auto">
              <Link href="/app/matches?tab=likes">
                <Heart /> See who likes you
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="primary" size="sm" className="w-auto px-5 sm:h-11 sm:px-6">
            <Link href="/app/discover">
              <Sparkles /> Discover people
            </Link>
          </Button>
        </div>
      </header>

      <section aria-label="Your SoftCash wallet" className="theme-wine wine-wash flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[var(--radius-card)] px-5 py-4">
        <span aria-hidden className="shrink-0 text-5xl leading-none">
          💵
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink/80">Your SoftCash wallet</p>
          <p className="font-display text-3xl font-extrabold text-ink">₦{Math.round(data.mySoftCash.balance).toLocaleString("en-NG")}</p>
        </div>
        <p className="hidden max-w-xs text-sm text-ink/80 lg:block">Dash friends, spray at owambe and climb the weekly leaderboard. Tops up every Monday.</p>
        <div className="flex gap-2">
          <Button asChild variant="coral">
            <Link href="/app/softcash">
              <span aria-hidden className="text-lg leading-none">💵</span> Dash someone
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/app/gifts">
              <Gift /> Send a gift
            </Link>
          </Button>
        </div>
      </section>

      <OwambeBanner />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.55fr_1fr]">
        <Card className="p-4 sm:p-5" aria-labelledby="vibe-title">
          <SectionTitle action={vibe.streak ? <StreakPill count={vibe.streak.currentCount} active={vibe.streak.activeToday} /> : null}>
            <span id="vibe-title" className="flex items-center gap-2">
              <Activity className="size-5 text-accent-ink" /> Daily Vibe Check
            </span>
          </SectionTitle>
          <VibeCarousel count={vibe.questions.length} startAt={Math.max(0, vibe.questions.findIndex((q) => !q.myChoice))} advance={vibeNext}>
            {vibe.questions.map((q, i) => (
              <div key={q.id}>
                <VibeQuestionCard q={q} stacked onPicked={() => {
                    const open = vibe.questions.map((x, j) => (j !== i && !x.myChoice ? j : -1)).filter((j) => j >= 0);
                    setVibeNext(open.find((j) => j > i) ?? open[0] ?? -1);
                  }} onAnswered={() => refetch({ requestPolicy: "network-only" })} />
              </div>
            ))}
          </VibeCarousel>
          {vibe.completed ? <p className="mt-3 text-sm font-semibold text-success">All done for today. See you tomorrow!</p> : null}
        </Card>

        <Card className="p-4 sm:p-5" aria-labelledby="daily-title">
          <SectionTitle action={<Badge tone="accent">Featured for you</Badge>}>
            <span id="daily-title" className="flex items-center gap-2">
              <Star className="size-5 text-accent-ink" /> Today&apos;s connection
            </span>
          </SectionTitle>
          <GoldenHour hasPick={Boolean(daily)}>
            {daily ? (
              <>
              <div className="flex gap-4">
                <Link href={`/app/profile/${daily.profile.id}`} className={cn("block w-28 shrink-0 overflow-hidden rounded-2xl sm:w-32", frameClass(daily.profile.frame))}>
                  <ProfileArt seed={daily.profile.avatarSeed} name={daily.profile.displayName} photoUrl={daily.profile.photos[0]?.url} className="aspect-[3/4] w-full text-3xl" rounded="rounded-none" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-extrabold text-ink">
                    {daily.profile.displayName}
                    {daily.profile.age ? `, ${daily.profile.age}` : ""} <VerifiedTick verified={daily.profile.isPhotoVerified} />
                  </p>
                  {daily.profile.city ? (
                    <p className="flex items-center gap-1 text-sm text-ink-muted">
                      <MapPin className="size-3.5" /> {daily.profile.city}
                    </p>
                  ) : null}
                  <div className="mt-2">
                    <IntentionBadges intentions={daily.profile.intentions} max={2} />
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{daily.profile.prompts[0]?.answer ?? daily.profile.bio ?? daily.reasons[0]?.label}</p>
                </div>
              </div>
              <Button asChild variant="primary" className="mt-4 w-full">
                <Link href={`/app/profile/${daily.profile.id}`}>
                  View profile <ArrowRight />
                </Link>
              </Button>
              </>
            ) : (
              <EmptyState icon={<Users />} title="No pick today" body="We'll suggest someone as soon as there's a great fit nearby. Try widening your preferences." />
            )}
          </GoldenHour>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.55fr_1fr]">
        <Card className="p-4 sm:p-5" aria-labelledby="matches-title">
          <SectionTitle action={<Link href="/app/matches" className="text-sm font-semibold text-accent-ink hover:underline">View all connections</Link>}>
            <span id="matches-title" className="flex items-center gap-2">
              <Users className="size-5 text-accent-ink" /> Your connections
            </span>
          </SectionTitle>
          {newestMatches.length ? (
            <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-1 pt-3 scrollbar-none">
              {newestMatches.map((m) => (
                <Link key={m.id} href={m.otherProfile ? `/app/profile/${m.otherProfile.id}` : `/app/matches/${m.id}`} className="w-[72px] shrink-0 text-center">
                  <span className="relative inline-block">
                    <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={64} className={cn("rounded-full ring-2", m.mode === "DATING" ? "ring-coral/60" : "ring-sage-soft")} />
                    {m.unreadCount ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-unread text-[10px] font-bold text-white">{m.unreadCount}</span> : null}
                  </span>
                  <span className="mt-1.5 block truncate text-xs font-semibold text-ink">
                    {m.otherProfile?.displayName} <VerifiedTick verified={m.otherProfile?.isPhotoVerified} />
                  </span>
                </Link>
              ))}
              {matches.length > newestMatches.length ? (
                <Link href="/app/matches" className="grid w-[72px] shrink-0 place-items-center text-center text-xs font-semibold text-ink-muted">
                  <span className="grid size-16 place-items-center rounded-full bg-ink/6 text-lg font-bold text-ink">+{matches.length - newestMatches.length}</span>
                  more
                </Link>
              ) : null}
            </div>
          ) : (
            <EmptyState icon={<Heart />} title="No connections yet" body="Like someone in Discover or join an activity to meet people." />
          )}
        </Card>

        <Card className="p-4 sm:p-5" aria-labelledby="coming-title">
          <SectionTitle action={<Link href="/app/activities" className="text-sm font-semibold text-accent-ink hover:underline">View full plans</Link>}>
            <span id="coming-title" className="flex items-center gap-2">
              <CalendarClock className="size-5 text-accent-ink" /> Upcoming plans
            </span>
          </SectionTitle>
          {comingUp.length ? (
            <ul className="space-y-2">
              {comingUp.map((a) => (
                <li key={a.id}>
                  <Link href={`/app/activities/${a.id}`} className="flex items-center gap-3 rounded-2xl border border-ink/8 p-3 transition hover:bg-canvas">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-center text-[11px] font-bold leading-tight text-accent-ink">{startsIn(a.startsAt)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{a.title}</span>
                      <span className="block truncate text-sm text-ink-muted">
                        {formatDateTime(a.startsAt)} · {a.areaLabel}
                      </span>
                    </span>
                    {a.pendingRequests.length ? (
                      <span className="shrink-0 rounded-full bg-unread px-2.5 py-1 text-xs font-bold text-white">{a.pendingRequests.length} to review</span>
                    ) : (
                      <Badge tone={a.isHost ? "plum" : "mint"}>{a.isHost ? "Hosting" : "Going"}</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              Nothing planned yet.{" "}
              <Link href="/app/activities" className="font-semibold text-accent-ink hover:underline">
                Find an activity
              </Link>{" "}
              or{" "}
              <Link href="/app/activities/new" className="font-semibold text-accent-ink hover:underline">
                host your own
              </Link>
              .
            </p>
          )}
        </Card>
      </div>

      <section aria-labelledby="next-title">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="next-title" className="font-display text-xl font-extrabold text-ink">
              Discover your next vibe
            </h2>
            <p className="text-sm text-ink-muted">People who match your energy, interests and intentions.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="primary">
              <Link href="/app/discover">For you</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/app/discover">
                <SlidersHorizontal /> Filters
              </Link>
            </Button>
          </div>
        </div>
        {discover?.discoverProfiles.cards.length ? (
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
            {discover.discoverProfiles.cards.map((c) => (
              <div key={c.profile.id} className="relative flex min-w-[86%] snap-start gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-3 shadow-soft sm:min-w-[60%] lg:min-w-0">
                <Link href={`/app/profile/${c.profile.id}`} aria-label={`${c.profile.displayName}'s profile`} className="absolute inset-0 rounded-[var(--radius-card)]" />
                <span className={cn("block w-28 shrink-0 overflow-hidden rounded-2xl", frameClass(c.profile.frame))}>
                  <ProfileArt seed={c.profile.avatarSeed} name={c.profile.displayName} photoUrl={c.profile.photos[0]?.url} className="aspect-[3/4] w-full text-2xl" rounded="rounded-none" />
                </span>
                <div className="pointer-events-none min-w-0 flex-1">
                  <p className="truncate font-display font-extrabold text-ink">
                    {c.profile.displayName}
                    {c.profile.age ? `, ${c.profile.age}` : ""} <VerifiedTick verified={c.profile.isPhotoVerified} />
                  </p>
                  {c.profile.city ? (
                    <p className="flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="size-3" /> {c.profile.city}
                    </p>
                  ) : null}
                  <div className="mt-1.5">
                    <IntentionBadges intentions={c.profile.intentions} max={1} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-muted">{c.profile.bio ?? c.reasons[0]?.label}</p>
                </div>
                <div className="relative z-10 flex flex-col justify-between">
                  <Button asChild size="icon-sm" variant="soft" aria-label={`Like ${c.profile.displayName}`}>
                    <Link href={`/app/profile/${c.profile.id}`}>
                      <Heart />
                    </Link>
                  </Button>
                  <Button asChild size="icon-sm" variant="ghost" aria-label={`Open ${c.profile.displayName}'s profile`}>
                    <Link href={`/app/profile/${c.profile.id}`}>
                      <MessageCircle />
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<Compass />} title="You're all caught up" body="Check back soon or browse everyone in Discover." action={<Button asChild variant="accent"><Link href="/app/discover">Open Discover</Link></Button>} />
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="p-4 sm:p-5" aria-labelledby="activities-title">
          <SectionTitle action={<Link href="/app/activities" className="text-sm font-semibold text-accent-ink hover:underline">View all</Link>}>
            <span id="activities-title" className="flex items-center gap-2">
              <CalendarHeart className="size-5 text-accent-ink" /> Upcoming activities
            </span>
          </SectionTitle>
          {data.discoverActivities.length ? (
            <ul className="space-y-2">
              {data.discoverActivities.slice(0, 3).map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-ink/8 p-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {formatDateTime(a.startsAt)} · {a.areaLabel}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {a.participantCount} going
                    </span>
                  </span>
                  <Button asChild size="sm" variant="primary">
                    <Link href={`/app/activities/${a.id}`}>{a.isParticipant || a.isHost ? "View" : "Join"}</Link>
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CalendarHeart />} title="Nothing scheduled nearby" body="Be the first: host an activity." action={<Button asChild variant="accent"><Link href="/app/activities/new">Host an activity</Link></Button>} />
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle action={<Link href="/app/gifts" className="text-sm font-semibold text-accent-ink hover:underline">View all</Link>}>
            <span className="flex items-center gap-2">
              <Gift className="size-5 text-accent-ink" /> Gifts received
            </span>
          </SectionTitle>
          {data.myGiftInventory.canClaimWeekly ? (
            <div className="mb-3 flex items-center justify-between rounded-2xl bg-accent-soft p-3 text-sm text-accent-ink">
              <span>Your {data.myGiftInventory.weeklyAllowanceTotal} free weekly gifts are ready.</span>
              <Button asChild size="sm" variant="accent">
                <Link href="/app/gifts">Claim</Link>
              </Button>
            </div>
          ) : null}
          {data.giftHistory.nodes.length ? (
            <ul className="space-y-2.5">
              {data.giftHistory.nodes.map((g) => (
                <li key={g.id} className="flex items-center gap-3">
                  <span className={cn("grid size-10 place-items-center rounded-xl", TONE_CLASSES[g.gift.tone])}>
                    <Gift className="size-5" aria-hidden />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-sm text-ink">
                    <strong>{g.counterpart?.displayName ?? "Someone"}</strong> sent you {g.gift.name}
                  </p>
                  <span className="text-xs text-ink-muted">{timeAgo(g.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No gifts received yet.</p>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Trophy className="size-5 shrink-0 text-accent-ink" /> Try something new this week
            </span>
          </SectionTitle>
          <ul className="space-y-3">
            {goals.map((g) => (
              <li key={g.text}>
                <Link href={g.href} className="block">
                  <span className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-ink">{g.text}</span>
                    <span className={cn("text-xs font-bold", g.done >= g.of ? "text-success" : "text-ink-muted")}>{g.done >= g.of ? "Done" : `${g.done}/${g.of}`}</span>
                  </span>
                  <Progress value={Math.round((g.done / g.of) * 100)} className="mt-1.5" label={g.text} />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/app/wrapped" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-accent-ink hover:underline">
            See your week <ArrowRight className="size-4" />
          </Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4">
          <MoodPicker current={me.profile?.mood} />
        </div>
        {me.profile && !me.profile.isPhotoVerified ? (
          <GetVerifiedCard />
        ) : me.profileCompletion.percent < 100 ? (
          <Card className="p-4 sm:p-5">
            <p className="font-display font-bold text-ink">Your profile is {me.profileCompletion.percent}% complete</p>
            <div className="mt-2">
              <ProfileNext missing={me.profileCompletion.missing} max={2} />
            </div>
            <Progress value={me.profileCompletion.percent} className="mt-3" label="Profile completion" />
          </Card>
        ) : null}
      </div>

      <PushPrompt />
      {fetching ? <span className="sr-only">Refreshing</span> : null}
    </div>
  );
}
