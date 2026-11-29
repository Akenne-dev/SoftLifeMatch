"use client";

import { ArrowRight, Bot, CalendarHeart, Dna, Gift, Heart, Mail, MessageCircle, Sparkles, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ActivityCard, DiscoveryCardView } from "@/components/app/cards";
import { SectionTitle } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { StreakPill, VibeQuestionCard } from "@/components/app/vibe-widget";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Card, EmptyState, ErrorNotice, Progress, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { HomeQuery, RequestEmailVerificationMutation } from "@/graphql/documents/account";
import { cn, timeAgo } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const { mode } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: HomeQuery });
  const [verifyState, requestVerification] = useMutation(RequestEmailVerificationMutation);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />;
  if (!data)
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-28 lg:col-span-3" />
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    );

  const me = data.me!;
  const vibe = data.dailyVibeCheck;
  const matches = data.myMatches.nodes;
  const newestMatches = matches.slice(0, 8);

  async function resend() {
    const res = await requestVerification({});
    const r = res.data?.requestEmailVerification;
    if (res.error) toast.error(errorMessage(res.error));
    else if (r?.demoPreview) toast(r.message, { description: "Demo: opening the link shown below", action: { label: "Open link", onClick: () => window.location.assign(r.demoPreview!) } });
    else if (r) toast(r.message);
  }

  const modeCopy = mode === "DATING" ? "You're in Dating mode" : mode === "FRIENDSHIP" ? "You're in Friendship & activity mode" : "You're seeing both modes";

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[var(--radius-panel)] bg-accent-gradient p-6 sm:p-8">
        <div className="relative max-w-xl">
          <p className="text-sm font-bold text-plum/70">{modeCopy}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-plum sm:text-4xl">
            {greeting()}, {me.profile?.displayName}
          </h1>
          <p className="mt-2 text-plum/80">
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

      {!me.emailVerified ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-plum/10 bg-white p-4">
          <p className="flex items-center gap-2 text-sm text-plum">
            <Mail className="size-4 text-accent-strong" /> Confirm your email to secure your account.
          </p>
          <Button size="sm" variant="soft" onClick={resend} disabled={verifyState.fetching}>
            Send link
          </Button>
        </div>
      ) : null}

      {me.profileCompletion.percent < 100 ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-plum">Your profile is {me.profileCompletion.percent}% complete</p>
              <p className="text-sm text-plum-muted">Next: {me.profileCompletion.missing.slice(0, 2).join(" · ")}</p>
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

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="vibe-title">
          <SectionTitle action={vibe.streak ? <StreakPill count={vibe.streak.currentCount} active={vibe.streak.activeToday} /> : null}>
            <span id="vibe-title" className="flex items-center gap-2">
              <Sparkles className="size-5 text-accent-strong" /> Daily Vibe Check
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
          {data.dailyConnection ? (
            <DiscoveryCardView card={data.dailyConnection} compact />
          ) : (
            <EmptyState icon={<Users />} title="No pick today" body="We'll suggest someone as soon as there's a great fit nearby. Try widening your preferences." />
          )}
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
              <Link key={m.id} href={`/app/matches/${m.id}`} className="w-20 shrink-0 text-center">
                <span className="relative inline-block">
                  <Avatar seed={m.otherProfile?.avatarSeed ?? m.id} name={m.otherProfile?.displayName ?? "?"} photoUrl={m.otherProfile?.photos[0]?.url} size={68} verified={m.otherProfile?.isPhotoVerified} className={cn("rounded-full ring-4", m.mode === "DATING" ? "ring-[#ffd6cf]" : "ring-mist")} />
                  {m.unreadCount ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-unread text-[10px] font-bold text-white">{m.unreadCount}</span> : null}
                </span>
                <span className="mt-1.5 block truncate text-xs font-semibold text-plum">{m.otherProfile?.displayName}</span>
                <span className="block text-[11px] text-plum-muted">{m.mode === "DATING" ? "Dating" : "Friends"}</span>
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
            <CalendarHeart className="size-5 text-accent-strong" /> Upcoming near you
          </span>
        </SectionTitle>
        {data.discoverActivities.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.discoverActivities.map((a) => (
              <ActivityCard key={a.id} activity={a} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<CalendarHeart />} title="Nothing scheduled nearby" body="Be the first: host an activity and invite people who share your interests." action={<Button asChild variant="accent"><Link href="/app/activities/new">Host an activity</Link></Button>} />
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5">
          <SectionTitle action={<Link href="/app/gifts" className="text-sm font-semibold text-accent-ink hover:underline">Gifts</Link>}>
            <span className="flex items-center gap-2">
              <Gift className="size-5 text-accent-strong" /> Gifts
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
                    <Icon name={g.gift.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-plum">
                      {g.counterpart?.displayName ?? "Someone"} sent {g.gift.name}
                    </p>
                    {g.message ? <p className="truncate text-xs text-plum-muted">“{g.message}”</p> : null}
                  </div>
                  <span className="text-xs text-plum-muted">{timeAgo(g.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-plum-muted">No gifts received yet.</p>
          )}
        </Card>
        <Card className="p-5">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Trophy className="size-5 text-accent-strong" /> Try something new this week
            </span>
          </SectionTitle>
          <div className="grid gap-2">
            {[
              { href: "/app/love-dna", icon: Dna, title: "Discover your Love DNA", body: "A playful look at how you connect." },
              { href: "/app/chemistry", icon: Sparkles, title: "Play Chemistry Mode", body: "A blind intro, reveals only if you both agree." },
              { href: "/app/matches", icon: MessageCircle, title: "Start a challenge", body: "“Would You Rather?” with a connection." },
              { href: "/app/cupid", icon: Bot, title: "Ask Cupid AI", body: "Bio ideas and conversation starters." },
            ].map(({ href, icon: I, title, body }) => (
              <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-cream">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <I className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-plum">{title}</span>
                  <span className="block text-xs text-plum-muted">{body}</span>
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
