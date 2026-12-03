"use client";

import { ChevronLeft, ChevronRight, Compass, Loader2, RefreshCw, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { DiscoveryCardView } from "@/components/app/cards";
import { PageHeader, VerifiedTick } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { CityField } from "@/components/app/location-fields";
import { MatchCelebration } from "@/components/app/match-celebration";
import { MemberSearch } from "@/components/app/member-search";
import { SwipeCard } from "@/components/app/swipe-card";
import { Button } from "@/components/ui/button";
import { Badge, Card, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, Skeleton, Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CompatibilityQuery, DiscoverQuery, PassProfileMutation, SendLikeMutation } from "@/graphql/documents/connect";
import type { ConnectionMode, DiscoveryCardFieldsFragment, DiscoveryMode } from "@/graphql/generated/graphql";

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
  const [filters, setFilters] = useState<{ city?: string; minAge?: number; maxAge?: number }>({});
  const [{ data, fetching, error }, refetch] = useQuery({ query: DiscoverQuery, variables: { mode, limit: 12, filters }, requestPolicy: "network-only" });
  const [likeState, like] = useMutation(SendLikeMutation);
  const [passState, pass] = useMutation(PassProfileMutation);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [explain, setExplain] = useState<{ id: string; mode: ConnectionMode } | null>(null);
  const [celebrate, setCelebrate] = useState<Parameters<typeof MatchCelebration>[0]["match"]>(null);

  const deck = useMemo<DiscoveryCardFieldsFragment[]>(() => (data?.discoverProfiles.cards ?? []).filter((c) => !dismissed.includes(c.profile.id + c.mode)), [data, dismissed]);
  const dismiss = (c: DiscoveryCardFieldsFragment) => setDismissed((d) => [...d, c.profile.id + c.mode]);

  // Which card is showing. The arrows move through the batch without deciding anything.
  const [position, setPosition] = useState(0);
  const at = deck.length ? ((position % deck.length) + deck.length) % deck.length : 0;
  const current = deck[at];
  const upNext = [...deck.slice(at + 1), ...deck.slice(0, at)].slice(0, 5);
  const arrow = "absolute top-60 z-20 hidden size-12 place-items-center rounded-full bg-surface text-ink shadow-lift transition hover:scale-105 lg:grid";
  // What a swipe to the right means for this card.
  const swipeMode = current ? (current.availableModes.includes(current.mode) ? current.mode : current.availableModes[0]) : undefined;
  const busy = likeState.fetching || passState.fetching;

  async function onLike(m: ConnectionMode) {
    if (!current) return;
    const res = await like({ input: { profileId: current.profile.id, mode: m } });
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data!.sendLike;
    if (r.isNewMatch && r.match) {
      setCelebrate({
        id: r.match.id,
        mode: r.match.mode,
        conversationId: r.match.conversationId,
        name: current.profile.displayName,
        seed: current.profile.avatarSeed,
        photoUrl: current.profile.photos[0]?.url,
      });
    } else toast.success(m === "DATING" ? `You liked ${current.profile.displayName}` : `Friend request sent to ${current.profile.displayName}`);
    dismiss(current);
  }

  async function onPass() {
    if (!current) return;
    const res = await pass({ profileId: current.profile.id, mode: current.mode });
    if (res.error) return toast.error(errorMessage(res.error));
    dismiss(current);
  }

  return (
    <div data-mode={mode}>
      <PageHeader
        eyebrow="Discover"
        title={mode === "DATING" ? "People you might click with" : mode === "FRIENDSHIP" ? "Your kind of people" : "Friends and dates, side by side"}
        description="Every suggestion explains why it appears. Only the person you ask sees your request, and nobody else can see who you connect with."
        actions={
          <>
            <Button variant={searching ? "accent" : "outline"} onClick={() => setSearching((s) => !s)} aria-pressed={searching}>
              {searching ? <X /> : <Search />} {searching ? "Close search" : "Search"}
            </Button>
            <Button variant="outline" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
              <SlidersHorizontal /> Filters
            </Button>
            <Button asChild variant="ghost">
              <Link href="/app/settings#preferences">Preferences</Link>
            </Button>
          </>
        }
      />

      {searching ? <MemberSearch countryCode={viewer.profile?.countryCode ?? "NG"} /> : null}

      <div hidden={searching}>
      <Tabs value={mode} onValueChange={(v) => setMode(v as DiscoveryMode)}>
        <TabsList aria-label="Discovery mode">
          {viewer.profile?.datingEnabled ? <TabsTrigger value="DATING">Dating</TabsTrigger> : null}
          {viewer.profile?.datingEnabled && viewer.profile?.friendshipEnabled ? <TabsTrigger value="COMBINED">Both</TabsTrigger> : null}
          {viewer.profile?.friendshipEnabled ? <TabsTrigger value="FRIENDSHIP">Friends</TabsTrigger> : null}
        </TabsList>
      </Tabs>

      {showFilters ? (
        <Card className="mt-4 grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
          <CityField countryCode={viewer.profile?.countryCode ?? "NG"} value={city} onChange={setCity} anyLabel="Anywhere" />
          <Field label="Min age">{(p) => <Input {...p} type="number" min={18} max={100} value={minAge} onChange={(e) => setMinAge(e.target.value)} />}</Field>
          <Field label="Max age">{(p) => <Input {...p} type="number" min={18} max={100} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />}</Field>
          <Button variant="accent" onClick={() => {
            setFilters({ city: city || undefined, minAge: minAge ? Number(minAge) : undefined, maxAge: maxAge ? Number(maxAge) : undefined });
            setPosition(0);
          }}>
            Apply
          </Button>
        </Card>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,440px)_1fr]">
        <div>
          {error ? (
            <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />
          ) : fetching && deck.length === 0 ? (
            <Skeleton className="aspect-[4/5] w-full rounded-[var(--radius-panel)]" />
          ) : current ? (
            <>
              <div className="relative">
                <SwipeCard key={current.profile.id + current.mode} disabled={busy} onPass={onPass} onLike={swipeMode ? () => void onLike(swipeMode) : undefined}>
                  <DiscoveryCardView card={current} onLike={onLike} onPass={onPass} onExplain={() => setExplain({ id: current.profile.id, mode: current.mode })} busy={busy} />
                </SwipeCard>
                {deck.length > 1 ? (
                  <>
                    <button type="button" className={`${arrow} -left-4`} onClick={() => setPosition(at - 1)} aria-label="Previous person">
                      <ChevronLeft />
                    </button>
                    <button type="button" className={`${arrow} -right-4`} onClick={() => setPosition(at + 1)} aria-label="Next person">
                      <ChevronRight />
                    </button>
                  </>
                ) : null}
              </div>
              <p className="mt-3 text-center text-sm text-ink-muted lg:hidden">Swipe right to like, left to pass, or use the buttons.</p>
              {deck.length > 1 ? (
                <p className="mt-3 hidden text-center text-sm text-ink-muted lg:block" aria-live="polite">
                  {at + 1} of {deck.length}
                </p>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={<Compass />}
              title="You're all caught up"
              body={data?.discoverProfiles.notice ?? "You've already liked or passed everyone who fits your filters and mode right now. New members join all the time. Widen your filters, tap See all members to browse everyone, or join an activity to meet people in person."}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="accent" onClick={() => { setDismissed([]); refetch(); }}>
                    {fetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} Refresh
                  </Button>
                  <Button variant="outline" onClick={() => setSearching(true)}>
                    <Search /> See all members
                  </Button>
                </div>
              }
            />
          )}
        </div>
        <aside className="space-y-4">
          <Card className="p-5">
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <Sparkles className="size-4 text-accent-ink" /> Up next
            </p>
            {upNext.length ? (
              <ul className="mt-3 space-y-2">
                {upNext.map((c) => (
                  <li key={c.profile.id + c.mode} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2 text-sm">
                    <span className="font-semibold text-ink">
                      {c.profile.displayName}
                      {c.profile.age ? `, ${c.profile.age}` : ""} <VerifiedTick verified={c.profile.isPhotoVerified} />
                    </span>
                    <span className="truncate text-xs text-ink-muted">{c.reasons[0]?.label ?? c.strength}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">That&apos;s everyone in this batch.</p>
            )}
          </Card>
          <Card className="p-5 text-sm text-ink-muted">
            <p className="font-display font-bold text-ink">How recommendations work</p>
            <p className="mt-2">
              Everyone can be discovered. People who fit your preferences and share your intention, interests and location are shown first. Use Search to find
              anyone.
            </p>
          </Card>
        </aside>
      </div>

      </div>

      <CompatibilityDialog profileId={explain?.id ?? null} mode={explain?.mode ?? null} onClose={() => setExplain(null)} />
      <MatchCelebration match={celebrate} onClose={() => setCelebrate(null)} />
    </div>
  );
}
