"use client";

import { ChevronLeft, ChevronRight, Compass, Dna, Heart, HeartHandshake, Loader2, RefreshCw, Search, SlidersHorizontal, Sparkles, Users, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ActivityCard } from "@/components/app/cards";
import { DiscoverPersonCard } from "@/components/app/discover-person-card";
import { useShell } from "@/components/app/shell";
import { CityField } from "@/components/app/location-fields";
import { MatchCelebration } from "@/components/app/match-celebration";
import { MemberSearch } from "@/components/app/member-search";
import { SwipeCard } from "@/components/app/swipe-card";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Badge, Card, Dialog, DialogContent, ErrorNotice, Field, Input, Skeleton, Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CompatibilityQuery, DiscoverActivitiesQuery, DiscoverInterestsQuery, DiscoverQuery, PassProfileMutation, SendLikeMutation } from "@/graphql/documents/connect";
import type { ConnectionMode, DiscoveryCardFieldsFragment, DiscoveryMode } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

const WIDE = "(min-width: 1024px)";
const watchWide = (change: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const readWide = () => window.matchMedia(WIDE).matches;

function CompatibilityDialog({ profileId, mode, onClose }: { profileId: string | null; mode: ConnectionMode | null; onClose: () => void }) {
  const [{ data, fetching, error }] = useQuery({ query: CompatibilityQuery, variables: { profileId: profileId ?? "", mode }, pause: !profileId });
  const c = data?.compatibilityExplanation;
  return (
    <Dialog open={Boolean(profileId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Why you're seeing this person" description="Based only on what you've both shared.">
        {fetching && !c ? <Skeleton className="h-40" /> : error ? <ErrorNotice message={errorMessage(error)} /> : c ? (
          <div className="space-y-4 text-sm">
            <p className={c.intentionCompatible ? "font-semibold text-success" : "font-semibold text-warning"}>{c.intentionAlignment}</p>
            {c.sharedInterests.length ? (
              <div className="flex flex-wrap gap-1.5">
                {c.sharedInterests.map((i) => (
                  <Badge key={i.id} tone="accent">
                    {i.name}
                  </Badge>
                ))}
              </div>
            ) : null}
            {c.highlights.length ? (
              <div>
                <p className="font-bold text-ink">What you share</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">
                  {c.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {c.differences.length ? (
              <div>
                <p className="font-bold text-ink">Where you differ</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">
                  {c.differences.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="rounded-xl bg-canvas p-3 text-xs text-ink-muted">{c.disclaimer}</p>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default function DiscoverPage() {
  const { mode: shellMode, viewer } = useShell();
  const wide = useSyncExternalStore(watchWide, readWide, () => false);
  // A local tab choice applies until the global mode switcher changes.
  const [modeChoice, setModeChoice] = useState<{ base: DiscoveryMode; mode: DiscoveryMode } | null>(null);
  const mode = modeChoice && modeChoice.base === shellMode ? modeChoice.mode : shellMode;
  const setMode = (m: DiscoveryMode) => {
    setModeChoice({ base: shellMode, mode: m });
    setPosition(0);
  };
  const [showFilters, setShowFilters] = useState(false);
  const [searching, setSearching] = useState(false);
  const [city, setCity] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [filters, setFilters] = useState<{ city?: string; minAge?: number; maxAge?: number; interestIds?: string[] }>({});
  const [{ data, fetching, error }, refetch] = useQuery({ query: DiscoverQuery, variables: { mode, limit: 12, filters }, requestPolicy: "network-only" });
  const [{ data: interestData }] = useQuery({ query: DiscoverInterestsQuery });
  const [{ data: activityData }] = useQuery({ query: DiscoverActivitiesQuery, requestPolicy: "cache-and-network" });
  const [likeState, like] = useMutation(SendLikeMutation);
  const [passState, pass] = useMutation(PassProfileMutation);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [explain, setExplain] = useState<{ id: string; mode: ConnectionMode } | null>(null);
  const [celebrate, setCelebrate] = useState<Parameters<typeof MatchCelebration>[0]["match"]>(null);
  const [allInterests, setAllInterests] = useState(false);

  const deck = useMemo<DiscoveryCardFieldsFragment[]>(() => (data?.discoverProfiles.cards ?? []).filter((c) => !dismissed.includes(c.profile.id + c.mode)), [data, dismissed]);
  const dismiss = (c: DiscoveryCardFieldsFragment) => setDismissed((d) => [...d, c.profile.id + c.mode]);

  // Which card is showing on a phone. The arrows move through the batch without deciding anything.
  const [position, setPosition] = useState(0);
  const at = deck.length ? ((position % deck.length) + deck.length) % deck.length : 0;
  const current = deck[at];
  // What a swipe to the right means for this card.
  const swipeMode = current ? (current.availableModes.includes(current.mode) ? current.mode : current.availableModes[0]) : undefined;
  const busy = likeState.fetching || passState.fetching;
  const activeInterest = filters.interestIds?.[0];
  const interests = interestData?.interests ?? [];
  const shownInterests = allInterests ? interests : interests.slice(0, 8);

  async function onLike(card: DiscoveryCardFieldsFragment, m: ConnectionMode) {
    const res = await like({ input: { profileId: card.profile.id, mode: m } });
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data!.sendLike;
    if (r.isNewMatch && r.match) {
      setCelebrate({
        id: r.match.id,
        mode: r.match.mode,
        conversationId: r.match.conversationId,
        name: card.profile.displayName,
        seed: card.profile.avatarSeed,
        photoUrl: card.profile.photos[0]?.url,
      });
    } else toast.success(m === "DATING" ? `You liked ${card.profile.displayName}` : `Friend request sent to ${card.profile.displayName}`);
    dismiss(card);
  }

  async function onPass(card: DiscoveryCardFieldsFragment) {
    const res = await pass({ profileId: card.profile.id, mode: card.mode });
    if (res.error) return toast.error(errorMessage(res.error));
    dismiss(card);
  }

  const personCard = (c: DiscoveryCardFieldsFragment, layout: "tile" | "wide") => (
    <DiscoverPersonCard key={c.profile.id + c.mode} card={c} layout={layout} busy={busy} onLike={(m) => void onLike(c, m)} onPass={() => void onPass(c)} onExplain={() => setExplain({ id: c.profile.id, mode: c.mode })} />
  );
  const arrow = "absolute top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-surface text-ink shadow-lift transition hover:scale-105";

  return (
    <div data-mode={mode} className="space-y-8">
      <header className="relative overflow-hidden">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink">Discover</p>
        <h1 className="mt-1 max-w-xl font-display text-3xl font-extrabold leading-tight text-ink sm:text-4xl lg:text-5xl">Your next connection could be here</h1>
        <p className="mt-2 max-w-lg text-ink-muted">Meet people who share your interests, energy and intentions.</p>
        <p className="mt-1 max-w-lg text-xs text-ink-muted">Only the person you ask sees your request, and nobody else can see who you connect with.</p>
        <Heart aria-hidden className="pointer-events-none absolute right-52 top-4 hidden size-20 -rotate-12 text-accent-strong/25 lg:block xl:right-72" strokeWidth={1} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/discover-hero.png"
          alt=""
          aria-hidden
          width={276}
          height={138}
          className="pointer-events-none absolute -top-2 right-0 hidden mix-blend-multiply h-36 w-auto select-none lg:block xl:h-44"
          style={{ maskImage: "linear-gradient(to bottom, #000 70%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, #000 70%, transparent 100%)" }}
        />
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 lg:shrink-0">
          <Tabs value={mode} onValueChange={(v) => setMode(v as DiscoveryMode)}>
            <TabsList aria-label="Discovery mode" className="w-full lg:w-auto">
              {viewer.profile?.datingEnabled ? <TabsTrigger value="DATING">Dating</TabsTrigger> : null}
              {viewer.profile?.datingEnabled && viewer.profile?.friendshipEnabled ? <TabsTrigger value="COMBINED">Both</TabsTrigger> : null}
              {viewer.profile?.friendshipEnabled ? <TabsTrigger value="FRIENDSHIP">Friends</TabsTrigger> : null}
            </TabsList>
          </Tabs>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            aria-label={searching ? "Close search" : "Search"}
            aria-pressed={searching}
            onClick={() => setSearching((s) => !s)}
            className={cn("flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border px-4 text-left text-sm transition", searching ? "border-accent-strong bg-accent-soft text-ink" : "border-ink/12 bg-surface text-ink-muted hover:border-ink/25")}
          >
            {searching ? <X className="size-4 shrink-0" /> : <Search className="size-4 shrink-0" />}
            <span className="truncate">{searching ? "Close search" : "Search people, interests or locations…"}</span>
          </button>
          <Button variant={showFilters ? "accent" : "outline"} className="h-11 shrink-0" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal /> <span className="hidden sm:inline">Filters</span>
            <span className="sm:hidden sr-only">Filters</span>
          </Button>
          <Button asChild variant="ghost" className="hidden shrink-0 sm:inline-flex">
            <Link href="/app/settings#preferences">Preferences</Link>
          </Button>
        </div>
      </div>

      {searching ? <MemberSearch countryCode={viewer.profile?.countryCode ?? "NG"} /> : null}

      <div hidden={searching} className="space-y-8">
        {showFilters ? (
          <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
            <CityField countryCode={viewer.profile?.countryCode ?? "NG"} value={city} onChange={setCity} anyLabel="Anywhere" />
            <Field label="Min age">{(p) => <Input {...p} type="number" min={18} max={100} value={minAge} onChange={(e) => setMinAge(e.target.value)} />}</Field>
            <Field label="Max age">{(p) => <Input {...p} type="number" min={18} max={100} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />}</Field>
            <Button
              variant="accent"
              onClick={() => {
                setFilters((f) => ({ ...f, city: city || undefined, minAge: minAge ? Number(minAge) : undefined, maxAge: maxAge ? Number(maxAge) : undefined }));
                setPosition(0);
              }}
            >
              Apply
            </Button>
          </Card>
        ) : null}

        <section aria-labelledby="picked-title">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 id="picked-title" className="font-display text-xl font-extrabold text-ink">
              People picked for your vibe
            </h2>
            <button type="button" onClick={() => { setDismissed([]); refetch(); }} className="flex items-center gap-1 text-sm font-semibold text-accent-ink hover:underline">
              {fetching ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Refresh
            </button>
          </div>
          {error ? (
            <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />
          ) : fetching && deck.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: wide ? 4 : 1 }, (_, i) => (
                <Skeleton key={i} className="h-80 rounded-3xl" />
              ))}
            </div>
          ) : deck.length === 0 ? (
            <div className="grid place-items-center rounded-[var(--radius-panel)] border border-ink/8 theme-ivory px-6 py-12 text-center shadow-soft">
              <span className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent-ink">
                <Compass className="size-8" />
              </span>
              <h3 className="mt-4 font-display text-2xl font-extrabold text-ink">You&apos;re all caught up!</h3>
              <p className="mt-2 max-w-md text-ink-muted">
                {data?.discoverProfiles.notice ?? "You've explored everyone in this batch. Your next connection might be just outside your current filters."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button variant="accent" onClick={() => { setDismissed([]); refetch(); }}>
                  {fetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} Refresh recommendations
                </Button>
                <Button variant="outline" onClick={() => setSearching(true)}>
                  <Search /> See all members
                </Button>
                <Button variant="outline" onClick={() => setShowFilters(true)}>
                  <SlidersHorizontal /> Adjust filters
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/app/activities">Explore activities</Link>
                </Button>
              </div>
            </div>
          ) : wide ? (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{deck.map((c) => personCard(c, "tile"))}</div>
          ) : (
            <div>
              <div className="relative">
                {current ? (
                  <SwipeCard key={current.profile.id + current.mode} disabled={busy} onPass={() => void onPass(current)} onLike={swipeMode ? () => void onLike(current, swipeMode) : undefined}>
                    {personCard(current, "wide")}
                  </SwipeCard>
                ) : null}
                {deck.length > 1 ? (
                  <>
                    <button type="button" className={`${arrow} -left-3`} onClick={() => setPosition(at - 1)} aria-label="Previous person">
                      <ChevronLeft />
                    </button>
                    <button type="button" className={`${arrow} -right-3`} onClick={() => setPosition(at + 1)} aria-label="Next person">
                      <ChevronRight />
                    </button>
                  </>
                ) : null}
              </div>
              <p className="mt-3 text-center text-sm text-ink-muted">Swipe right to like, left to pass, or use the buttons.</p>
              {deck.length > 1 ? (
                <div className="mt-2 flex justify-center gap-1.5" aria-label={`${at + 1} of ${deck.length}`}>
                  {deck.slice(0, 8).map((c, i) => (
                    <span key={c.profile.id + c.mode} className={cn("size-1.5 rounded-full", i === at ? "bg-accent-strong" : "bg-ink/20")} aria-hidden />
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </section>

        {interests.length ? (
          <section aria-labelledby="interest-title">
            <div className="mb-3 flex items-end justify-between gap-3">
              <h2 id="interest-title" className="font-display text-xl font-extrabold text-ink">
                Discover by interest
              </h2>
              <button type="button" onClick={() => setAllInterests((v) => !v)} className="text-sm font-semibold text-accent-ink hover:underline">
                {allInterests ? "Show fewer" : "Explore all interests"}
              </button>
            </div>
            <div className={cn("-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0", allInterests && "sm:flex-wrap")}>
              {shownInterests.map((i) => {
                const on = activeInterest === i.id;
                return (
                  <button
                    key={i.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setFilters((f) => ({ ...f, interestIds: on ? undefined : [i.id] }));
                      setPosition(0);
                    }}
                    className={cn("flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition", on ? "border-accent-strong bg-accent-strong text-white" : "border-ink/10 theme-ivory text-ink hover:border-ink/25")}
                  >
                    <span className={cn("grid size-8 place-items-center rounded-xl", on ? "bg-white/20" : "bg-accent-soft text-accent-ink")}>
                      <Icon name={i.icon} className="size-4" />
                    </span>
                    {i.name}
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {activityData?.discoverActivities.length ? (
          <section aria-labelledby="activity-title">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 id="activity-title" className="font-display text-xl font-extrabold text-ink">
                  Activity people near you
                </h2>
                <p className="text-sm text-ink-muted">Meet people attending upcoming activities and events.</p>
              </div>
              <Button asChild variant="primary" size="sm">
                <Link href="/app/activities">Explore activities</Link>
              </Button>
            </div>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3 [&>*]:min-w-[78%] [&>*]:snap-start sm:[&>*]:min-w-0">
              {activityData.discoverActivities.slice(0, 3).map((a) => (
                <ActivityCard key={a.id} activity={a} />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-labelledby="more-title">
          <h2 id="more-title" className="mb-3 font-display text-xl font-extrabold text-ink">
            More ways to connect
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { href: "/app/chemistry", icon: Sparkles, title: "Chemistry Mode", body: "A blind intro that reveals only if you both agree." },
              { href: "/app/activities", icon: Users, title: "Communities", body: "Join groups around the things you love." },
              { href: "/app/double-dates", icon: HeartHandshake, title: "Double Dates", body: "Meet as two pairs, with less pressure." },
              { href: "/app/love-dna", icon: Dna, title: "Love DNA", body: "A playful look at how you connect." },
            ].map(({ href, icon: I, title, body }) => (
              <Link key={title} href={href} className="flex flex-col gap-2 rounded-3xl border border-ink/8 theme-ivory p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
                  <I className="size-5" />
                </span>
                <span className="font-display font-bold text-ink">{title}</span>
                <span className="text-xs text-ink-muted">{body}</span>
              </Link>
            ))}
          </div>
        </section>

        <Card className="p-4 text-sm text-ink-muted sm:p-5">
          <p className="font-display font-bold text-ink">How recommendations work</p>
          <p className="mt-1">Everyone can be discovered. People who fit your preferences and share your intention, interests and location are shown first. Use Search to find anyone.</p>
        </Card>
      </div>

      <CompatibilityDialog profileId={explain?.id ?? null} mode={explain?.mode ?? null} onClose={() => setExplain(null)} />
      <MatchCelebration match={celebrate} onClose={() => setCelebrate(null)} />
    </div>
  );
}
