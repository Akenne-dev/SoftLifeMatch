"use client";

import { ArrowRight, CalendarHeart, Loader2, MapPin, Plus, Search, Ticket } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useClient, useQuery } from "urql";
import { ActivityCard } from "@/components/app/cards";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { Cinema } from "@/components/app/cinema";
import { Communities } from "@/components/app/communities";
import { EventCard } from "@/components/app/event-card";
import { CityField } from "@/components/app/location-fields";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Card, Chip, EmptyState, ErrorNotice, NativeSelect, Skeleton, Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ActivitiesQuery } from "@/graphql/documents/connect";
import { EventCitiesQuery, PublicEventsQuery } from "@/graphql/documents/events";
import type { ActivityIntention, PublicEventCardFieldsFragment } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";
import { sized } from "@/lib/media";

type When = "any" | "today" | "weekend" | "month";
const DAY = 86_400_000;

/** Start and end of the chosen period, on the viewer's clock. */
function range(when: When): { from: string | null; to: string | null } {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (when === "today") return { from: now.toISOString(), to: new Date(startOfDay.getTime() + DAY).toISOString() };
  if (when === "weekend") {
    const toSat = (6 - startOfDay.getDay() + 7) % 7;
    const sat = new Date(startOfDay.getTime() + (startOfDay.getDay() === 0 ? -1 : toSat) * DAY);
    const from = Math.max(now.getTime(), sat.getTime());
    return { from: new Date(from).toISOString(), to: new Date(sat.getTime() + 2 * DAY).toISOString() };
  }
  if (when === "month") return { from: now.toISOString(), to: new Date(startOfDay.getTime() + 30 * DAY).toISOString() };
  return { from: null, to: null };
}

const WHEN: { value: When; label: string }[] = [
  { value: "any", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "weekend", label: "This weekend" },
  { value: "month", label: "Next 30 days" },
];

/** Real-world events: from the organiser's own listing, with a link out. Plans from members live in the other tab. */
function PublicEvents({ categories, myCity }: { categories: { id: string; name: string; icon: string }[]; myCity: string }) {
  const client = useClient();
  const [{ data: cityData }] = useQuery({ query: EventCitiesQuery });
  const cities = cityData?.eventCities ?? [];
  const [city, setCity] = useState<string | null>(null); // null until the person chooses: then it follows their own city
  const chosen = city ?? (cities.find((c) => c.name.toLowerCase() === myCity.toLowerCase())?.name ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [when, setWhen] = useState<When>("any");
  const [free, setFree] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const period = useMemo(() => range(when), [when]);
  const filter = { city: chosen || null, categoryId, search: search || null, from: period.from, to: period.to, freeOnly: free };
  const [{ data, fetching, error }, refetch] = useQuery({ query: PublicEventsQuery, variables: { filter }, requestPolicy: "cache-and-network" });
  // Extra pages belong to the filters they were loaded for; change the filters and they are ignored.
  const filterKey = JSON.stringify(filter);
  const [extra, setExtra] = useState<{ key: string; items: PublicEventCardFieldsFragment[]; after: string | null; has: boolean } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const mine = extra && extra.key === filterKey ? extra : null;

  const firstPage = data?.publicEvents.nodes ?? [];
  const after = mine ? mine.after : (data?.publicEvents.pageInfo.endCursor ?? null);
  const hasMore = mine ? mine.has : Boolean(data?.publicEvents.pageInfo.hasNextPage);
  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    const res = await client.query(PublicEventsQuery, { filter, after }, { requestPolicy: "network-only" }).toPromise();
    setLoadingMore(false);
    if (res.data) {
      setExtra({ key: filterKey, items: [...(mine?.items ?? []), ...res.data.publicEvents.nodes], after: res.data.publicEvents.pageInfo.endCursor ?? null, has: res.data.publicEvents.pageInfo.hasNextPage });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the filter is read through filterKey
  }, [client, filterKey, after, mine]);

  const events = [...firstPage, ...(mine?.items ?? [])];
  const weekend = range("weekend");
  const thisWeekend = when === "any" ? events.filter((e) => new Date(e.startsAt) >= new Date(weekend.from!) && new Date(e.startsAt) < new Date(weekend.to!)) : [];
  const rest = events.filter((e) => !thisWeekend.includes(e));
  const byCity = [...events.reduce((m, e) => m.set(e.city, [...(m.get(e.city) ?? []), e]), new Map<string, PublicEventCardFieldsFragment[]>()).entries()].sort(
    (a, b) => (cities.find((c) => c.name === b[0])?.upcomingCount ?? b[1].length) - (cities.find((c) => c.name === a[0])?.upcomingCount ?? a[1].length),
  );
  const grid = (list: PublicEventCardFieldsFragment[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((e) => (
        <EventCard key={e.id} event={e} />
      ))}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search events</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search events, venues or organisers…" className="h-11 w-full rounded-full border border-ink/12 bg-surface pl-10 pr-4 text-sm text-ink outline-none focus:border-accent-strong" />
        </label>
        <NativeSelect aria-label="City" value={chosen} onChange={(e) => setCity(e.target.value)} className="sm:w-52">
          <option value="">All of Nigeria</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.name}>
              {c.name}
              {c.state && c.state !== c.name ? `, ${c.state}` : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      {cities.some((c) => c.upcomingCount > 0) ? (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Events by city">
          <Chip selected={!chosen} onClick={() => setCity("")} className="shrink-0">
            All of Nigeria
          </Chip>
          {[...cities]
            .filter((c) => c.upcomingCount > 0 || c.name === chosen)
            .sort((a, b) => b.upcomingCount - a.upcomingCount)
            .map((c) => (
              <Chip key={c.slug} selected={chosen === c.name} onClick={() => setCity(c.name)} className="shrink-0">
                <MapPin /> {c.name} <span className="opacity-70">({c.upcomingCount})</span>
              </Chip>
            ))}
        </div>
      ) : null}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filter events by category">
        <Chip selected={!categoryId} onClick={() => setCategoryId(null)}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(categoryId === c.id ? null : c.id)} className="shrink-0">
            <Icon name={c.icon} /> {c.name}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter events by date">
        {WHEN.map((w) => (
          <Chip key={w.value} selected={when === w.value} onClick={() => setWhen(w.value)}>
            {w.label}
          </Chip>
        ))}
        <Chip selected={free} onClick={() => setFree((f) => !f)}>
          Free entry
        </Chip>
      </div>

      {error && !data ? (
        <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />
      ) : fetching && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-3xl" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Ticket />}
          title="No events listed yet"
          body={chosen ? `We haven't listed any upcoming events in ${chosen} for these filters. Try another city or date, or look at what members are planning.` : "We haven't listed any upcoming events for these filters yet. Check back soon, or look at what members are planning."}
        />
      ) : (
        <div className="space-y-8">
          {!chosen ? (
            // All of Nigeria: one section per city, busiest first.
            byCity.map(([name, list]) => {
              const total = cities.find((c) => c.name.toLowerCase() === name.toLowerCase())?.upcomingCount ?? list.length;
              return (
                <section key={name} aria-label={`Events in ${name}`}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <SectionTitle>Events in {name}</SectionTitle>
                    {total > Math.min(list.length, 6) ? (
                      <Button variant="ghost" size="sm" onClick={() => setCity(name)}>
                        See all {total} <ArrowRight />
                      </Button>
                    ) : null}
                  </div>
                  {grid(list.slice(0, 6))}
                </section>
              );
            })
          ) : null}
          {chosen && thisWeekend.length ? (
            <div>
              <SectionTitle>Happening this weekend</SectionTitle>
              {grid(thisWeekend)}
            </div>
          ) : null}
          {chosen && rest.length ? (
            <div>
              {thisWeekend.length ? <SectionTitle>Coming up</SectionTitle> : null}
              {grid(rest)}
            </div>
          ) : null}
          {hasMore ? (
            <div className="text-center">
              <Button variant="outline" onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? <Loader2 className="animate-spin" /> : null} Show more events
              </Button>
            </div>
          ) : null}
        </div>
      )}
      <p className="text-xs text-ink-muted">Events come from public listings (such as Google Events) and their organisers. SoftLifeMatch doesn&apos;t organise them or sell their tickets. Details can change, so check the organiser&apos;s page before you go.</p>
    </div>
  );
}

export default function ActivitiesPage() {
  const { viewer } = useShell();
  const myCity = viewer.profile?.city ?? "";
  const countryCode = viewer.profile?.countryCode ?? "NG";
  const [tab, setTab] = useState<"events" | "cinema" | "plans" | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [intention, setIntention] = useState<ActivityIntention | "">("");
  const filter = { categoryId, city: city || null, intention: intention || null };
  const [{ data, fetching, error }, refetch] = useQuery({ query: ActivitiesQuery, variables: { filter } });
  // Is there anything listed in public events? If so that tab opens first; otherwise the member plans do.
  const [{ data: eventsPeek, fetching: peeking }] = useQuery({ query: PublicEventsQuery, variables: { filter: {} } });
  const hasEvents = (eventsPeek?.publicEvents.nodes.length ?? 0) > 0;
  const active = tab ?? (hasEvents ? "events" : "plans");

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;

  const all = data?.activities.nodes ?? [];
  // Without a chosen place, what's happening around you comes first.
  const near = !city && myCity ? all.filter((a) => a.city.toLowerCase() === myCity.toLowerCase()) : [];
  const rest = all.filter((a) => !near.includes(a));
  const postButton = (
    <Button asChild variant="accent">
      <Link href="/app/activities/new">
        <Plus /> Post an activity
      </Link>
    </Button>
  );
  const grid = (list: typeof all) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((a) => (
        <ActivityCard key={a.id} activity={a} />
      ))}
    </div>
  );
  const myPlans = data?.myActivities ?? [];

  return (
    <div className="space-y-6" data-mode="FRIENDSHIP">
      <PageHeader
        eyebrow="Activities"
        title="What's happening around you"
        description={active === "cinema" ? "Films in cinemas around Nigeria. Pick one and make it a movie night." : active === "events" ? "Discover events, experiences and exciting things happening around Nigeria." : "Everything here is posted by members. Share your own plan and approve who joins. Listings show an area, never an exact address."}
        actions={postButton}
      />

      <Tabs value={active} onValueChange={(v) => setTab(v as "events" | "cinema" | "plans")}>
        <TabsList aria-label="Activities">
          <TabsTrigger value="events">Public events</TabsTrigger>
          <TabsTrigger value="cinema">Cinema</TabsTrigger>
          <TabsTrigger value="plans">Community plans</TabsTrigger>
        </TabsList>
      </Tabs>

      {active === "cinema" ? (
        <Cinema myCity={myCity} movieCategoryId={data?.activityCategories.find((c) => c.name === "Movies")?.id ?? null} />
      ) : peeking && tab === null ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : active === "events" ? (
        <PublicEvents categories={data?.activityCategories ?? []} myCity={myCity} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filter by category">
              <Chip selected={!categoryId} onClick={() => setCategoryId(null)}>
                All
              </Chip>
              {data?.activityCategories.map((c) => (
                <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id === categoryId ? null : c.id)} className="shrink-0">
                  <Icon name={c.icon} /> {c.name}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-52">
                <CityField countryCode={countryCode} value={city} onChange={setCity} anyLabel="Anywhere" />
              </div>
              <NativeSelect aria-label="Intention" value={intention} onChange={(e) => setIntention(e.target.value as ActivityIntention | "")} className="w-full sm:w-52">
                <option value="">Any intention</option>
                <option value="FRIENDSHIP">Friendship</option>
                <option value="DATING">Dating</option>
                <option value="OPEN">Open to both</option>
              </NativeSelect>
            </div>
            <div className="space-y-8">
              {fetching && !data ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
              ) : all.length === 0 ? (
                <EmptyState icon={<CalendarHeart />} title="Nothing posted yet" body={`Be the first to post something${city || myCity ? ` in ${city || myCity}` : ""}.`} action={postButton} />
              ) : (
                <>
                  {!city && myCity ? (
                    <div>
                      <SectionTitle>In {myCity}</SectionTitle>
                      {near.length ? grid(near) : <p className="text-sm text-ink-muted">Nothing posted in {myCity} yet. Yours could be the first.</p>}
                    </div>
                  ) : null}
                  {rest.length ? (
                    <div>
                      {!city && myCity ? <SectionTitle>Elsewhere</SectionTitle> : null}
                      {grid(rest)}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <aside className="space-y-5">
            {myPlans.length ? (
              <Card className="p-4">
                <SectionTitle>Your plans</SectionTitle>
                <ul className="space-y-2">
                  {myPlans.slice(0, 4).map((a) => (
                    <li key={a.id}>
                      <Link href={`/app/activities/${a.id}`} className="flex items-center gap-3 rounded-2xl border border-ink/8 p-2.5 transition hover:bg-canvas">
                        <span className={cn("grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-accent-soft text-accent-ink")}>
                          {a.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser
                            <img src={sized(a.imageUrl, 160)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                          ) : (
                            <Icon name={a.category.icon} className="size-5" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                          <span className="block truncate text-xs text-ink-muted">{a.participantCount} going · {a.isHost ? "Hosting" : "Going"}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
            <Card className="bg-sage-soft p-5 text-center">
              <p className="font-display text-lg font-extrabold text-ink">Host an activity</p>
              <p className="mt-1 text-sm text-ink-muted">Plan a brunch, game night, workout or trip and invite others to join. You approve who comes.</p>
              <Button asChild variant="accent" className="mt-4 w-full">
                <Link href="/app/activities/new">
                  <Plus /> Post an activity
                </Link>
              </Button>
            </Card>
            <Communities
              communities={data?.discoverCommunities ?? []}
              categories={data?.activityCategories ?? []}
              countryCode={countryCode}
              narrow
              onChanged={() => refetch({ requestPolicy: "network-only" })}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
