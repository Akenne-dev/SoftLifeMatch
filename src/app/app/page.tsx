"use client";

import { ArrowRight, Bot, Plus, CalendarClock, CalendarHeart, Dna, Gift, Heart, MessageCircle, Sparkles, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { ProfileNext } from "@/components/app/profile-next";
import { PushPrompt } from "@/components/app/push-settings";
import { useQuery } from "urql";
import { ActivityCard, DiscoveryCardView } from "@/components/app/cards";
import { SectionTitle, VerifiedTick } from "@/components/app/common";
import { GetVerifiedCard } from "@/components/app/get-verified";
import { GoldenHour } from "@/components/app/golden-hour";
import { MoodPicker } from "@/components/app/mood-picker";
import { OwambeBanner } from "@/components/app/owambe-banner";
import { useShell } from "@/components/app/shell";
import { StreakPill, VibeQuestionCard } from "@/components/app/vibe-widget";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Progress, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { HomeQuery } from "@/graphql/documents/account";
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

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { mode } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: HomeQuery });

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
  const newestMatches = matches.slice(0, 8);
  // Plans the member is hosting or has been accepted into, soonest first.
  const comingUp = data.myActivities
    .filter((a) => (a.isHost || a.isParticipant) && (a.status === "OPEN" || a.status === "FULL") && msUntil(a.endsAt ?? new Date(a.startsAt).getTime() + 3 * 3_600_000) > 0)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 3);

  const modeCopy = mode === "DATING" ? "You're in Dating mode" : mode === "FRIENDSHIP" ? "You're in Friendship & activity mode" : "You're seeing both modes";

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden theme-ivory rounded-[var(--radius-panel)] p-6 sm:p-8">
        <div className="relative max-w-xl">
          <Link href="/app/profile" className="mb-3 inline-flex items-center gap-3" aria-label={me.profile?.photos[0] ? "Your profile" : "Add your profile photo"}>
            <span className="relative inline-block">
              <Avatar seed={me.profile?.avatarSeed ?? me.id} name={me.profile?.displayName ?? "You"} photoUrl={me.profile?.photos[0]?.url} size={64} className="rounded-full ring-4 ring-surface" />
              {!me.profile?.photos[0] ? (
                <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-accent-strong text-white ring-2 ring-surface">
                  <Plus className="size-4" aria-hidden />
                </span>
              ) : null}
            </span>
            {!me.profile?.photos[0] ? <span className="text-sm font-semibold text-ink">Add your photo</span> : null}
          </Link>
          <p className="text-sm font-bold text-ink/70">{modeCopy}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-ink sm:text-4xl">
            {greeting()}, {me.profile?.displayName} <VerifiedTick verified={me.profile?.isPhotoVerified} />
          </h1>
          <p className="mt-2 text-ink/80">
            {data.unreadCounts.messages ? `${data.unreadCounts.messages} unread ${data.unreadCounts.messages === 1 ? "message" : "messages"}` : "No unread messages"}
            {data.unreadCounts.likes ? ` · ${data.unreadCounts.likes} ${data.unreadCounts.likes === 1 ? "person likes" : "people like"} you` : ""}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild variant="primary">
              <Link href="/app/discover">
                <Sparkles /> Discover people
              </Link>
            </Button>
            {data.unreadCounts.likes ? (
              <Button asChild variant="light">
                <Link href="/app/matches?tab=likes">
                  <Heart /> See who likes you
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      <OwambeBanner />

      <div className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4">
        <MoodPicker current={me.profile?.mood} />
      </div>

      {me.profile && !me.profile.isPhotoVerified ? <GetVerifiedCard /> : null}

      <Link href="/app/wrapped" className="flex items-center gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 transition hover:-translate-y-0.5">
        <span aria-hidden className="text-3xl">📊</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display font-bold text-ink">Your week on SoftLifeMatch</span>
          <span className="block text-sm text-ink-muted">See your likes, connections and streak, and share it.</span>
        </span>
        <ArrowRight className="size-5 text-ink-muted" />
      </Link>

      <Link href="/app/softcash" className="theme-wine wine-wash flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] p-5 transition hover:-translate-y-0.5">
        <span aria-hidden className="text-4xl">💸</span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold text-ink">Your SoftCash: ₦{Math.round(data.mySoftCash.balance).toLocaleString("en-NG")}</p>
          <p className="text-sm text-ink/80">Dash anybody, spray at owambe and climb the weekly leaderboard.</p>
        </div>
        <span className="rounded-full bg-coral px-4 py-2 text-sm font-bold text-ink">Dash someone</span>
      </Link>

      <PushPrompt />

      <section aria-labelledby="coming-title">
        <Card className="p-5">
          <SectionTitle
            action={
              <Link href="/app/activities" className="text-sm font-semibold text-accent-ink hover:underline">
                Your plans
              </Link>
            }
          >
            <span id="coming-title" className="flex items-center gap-2">
              <CalendarClock className="size-5 text-accent-ink" /> Coming up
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
                        {formatDateTime(a.startsAt)} · {a.areaLabel}, {a.city}
                      </span>
                    </span>
                    {a.pendingRequests.length ? (
                      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-unread px-2.5 py-1 text-xs font-bold text-white">
                        <span className="size-2 rounded-full bg-white" aria-hidden />
                        {a.pendingRequests.length} {a.pendingRequests.length === 1 ? "wants" : "want"} to join
                      </span>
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
      </section>

      {me.profileCompletion.percent < 100 ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-ink">Your profile is {me.profileCompletion.percent}% complete</p>
              <div className="mt-2">
                <ProfileNext missing={me.profileCompletion.missing} max={3} />
              </div>
            </div>
            <Button asChild size="sm" variant="soft">
              <Link href="/app/profile">
                Finish profile <ArrowRight />
              </Link>
            </Button>
          </div>
          <Progress value={me.profileCompletion.percent} className="mt-4" label="Profile completion" />
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="vibe-title">
          <SectionTitle action={vibe.streak ? <StreakPill count={vibe.streak.currentCount} active={vibe.streak.activeToday} /> : null}>
            <span id="vibe-title" className="flex items-center gap-2">
              <Sparkles className="size-5 text-accent-ink" /> Daily Vibe Check
            </span>
          </SectionTitle>
          <div className="space-y-3">
            {vibe.questions.map((q) => (
              <VibeQuestionCard key={q.id} q={q} onAnswered={() => refetch({ requestPolicy: "network-only" })} />
            ))}
          </div>
          {vibe.completed ? <p className="mt-3 text-sm font-semibold text-success">All done for today. See you tomorrow!</p> : null}
        </section>

        <section aria-labelledby="daily-title">
          <SectionTitle>
            <span id="daily-title">Today&apos;s connection</span>
          </SectionTitle>
          <GoldenHour hasPick={Boolean(data.dailyConnection)}>
            {data.dailyConnection ? (
              <DiscoveryCardView card={data.dailyConnection} compact />
            ) : (
              <EmptyState icon={<Users />} title="No pick today" body="We'll suggest someone as soon as there's a great fit nearby. Try widening your preferences." />
            )}
          </GoldenHour>
        </section>
      </div>

      <section aria-labelledby="matches-title">
        <SectionTitle
          action={
            <Link href="/app/matches" className="text-sm font-semibold text-accent-ink hover:underline">
              All matches
            </Link>
          }
        >
          <span id="matches-title">Your connections</span>
        </SectionTitle>
        {newestMatches.length ? (
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
            {newestMatches.map((m) => (
              <Link key={m.id} href={m.otherProfile ? `/app/profile/${m.otherProfile.id}` : `/app/matches/${m.id}`} className="w-20 shrink-0 text-center">
                <span className="relative inline-block">
                  <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={68} verified={m.otherProfile?.isPhotoVerified} className={cn("rounded-full ring-4", m.mode === "DATING" ? "ring-coral/40" : "ring-sage-soft")} />
                  {m.unreadCount ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-unread text-[10px] font-bold text-white">{m.unreadCount}</span> : null}
                </span>
                <span className="mt-1.5 block truncate text-xs font-semibold text-ink">{m.otherProfile?.displayName} <VerifiedTick verified={m.otherProfile?.isPhotoVerified} /></span>
                <span className="block text-[11px] text-ink-muted">{m.mode === "DATING" ? "Dating" : "Friends"}</span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon={<Heart />} title="No connections yet" body="Like someone in Discover or join an activity to meet people." />
        )}
      </section>

      <section aria-labelledby="activities-title">
        <SectionTitle
          action={
            <Link href="/app/activities" className="text-sm font-semibold text-accent-ink hover:underline">
              Explore activities
            </Link>
          }
        >
          <span id="activities-title" className="flex items-center gap-2">
            <CalendarHeart className="size-5 text-accent-ink" /> Upcoming near you
          </span>
        </SectionTitle>
        {data.discoverActivities.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.discoverActivities.map((a) => (
              <ActivityCard key={a.id} activity={a} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<CalendarHeart />} title="Nothing scheduled nearby" body="Be the first: host an activity and invite people who share your interests." action={<Button asChild variant="accent"><Link href="/app/activities/new">Host an activity</Link></Button>} />
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle action={<Link href="/app/gifts" className="text-sm font-semibold text-accent-ink hover:underline">Gifts</Link>}>
            <span className="flex items-center gap-2">
              <Gift className="size-5 text-accent-ink" /> Gifts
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
            <ul className="space-y-2">
              {data.giftHistory.nodes.map((g) => (
                <li key={g.id} className="flex items-center gap-3">
                  <span className={cn("grid size-10 place-items-center rounded-xl", TONE_CLASSES[g.gift.tone])}>
                    <span aria-hidden className="text-xl leading-none">{g.gift.icon}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {g.counterpart?.displayName ?? "Someone"} sent {g.gift.name}
                    </p>
                    {g.message ? <p className="truncate text-xs text-ink-muted">“{g.message}”</p> : null}
                  </div>
                  <span className="text-xs text-ink-muted">{timeAgo(g.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No gifts received yet.</p>
          )}
        </Card>
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Trophy className="size-5 text-accent-ink" /> Try something new this week
            </span>
          </SectionTitle>
          <div className="grid grid-cols-1 gap-2">
            {[
              { href: "/app/love-dna", icon: Dna, title: "Discover your Love DNA", body: "A playful look at how you connect." },
              { href: "/app/chemistry", icon: Sparkles, title: "Play Chemistry Mode", body: "A blind intro, reveals only if you both agree." },
              { href: "/app/matches", icon: MessageCircle, title: "Start a challenge", body: "“Would You Rather?” with a connection." },
              { href: "/app/cupid", icon: Bot, title: "Ask Cupid AI", body: "Bio ideas and conversation starters." },
            ].map(({ href, icon: I, title, body }) => (
              <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-canvas">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <I className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{title}</span>
                  <span className="block text-xs text-ink-muted">{body}</span>
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
      {fetching ? <span className="sr-only">Refreshing</span> : null}
    </div>
  );
}
