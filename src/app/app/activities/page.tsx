"use client";

import { CalendarHeart, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "urql";
import { ActivityCard } from "@/components/app/cards";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { Communities } from "@/components/app/communities";
import { CityField } from "@/components/app/location-fields";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Chip, EmptyState, ErrorNotice, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ActivitiesQuery } from "@/graphql/documents/connect";
import type { ActivityIntention } from "@/graphql/generated/graphql";

export default function ActivitiesPage() {
  const { viewer } = useShell();
  const myCity = viewer.profile?.city ?? "";
  const countryCode = viewer.profile?.countryCode ?? "NG";
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [intention, setIntention] = useState<ActivityIntention | "">("");
  const filter = { categoryId, city: city || null, intention: intention || null };
  const [{ data, fetching, error }, refetch] = useQuery({ query: ActivitiesQuery, variables: { filter } });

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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((a) => (
        <ActivityCard key={a.id} activity={a} />
      ))}
    </div>
  );

  return (
    <div className="space-y-8" data-mode="FRIENDSHIP">
      <PageHeader
        eyebrow="Activities"
        title="What's happening around you"
        description="Everything here is posted by members. Share your own plan and approve who joins. Listings show an area, never an exact address."
        actions={postButton}
      />

      {data?.myActivities.length ? (
        <section>
          <SectionTitle>Your plans</SectionTitle>
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
            {data.myActivities.map((a) => (
              <ActivityCard key={a.id} activity={a} className="w-72 shrink-0" />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none" role="group" aria-label="Filter by category">
          <Chip selected={!categoryId} onClick={() => setCategoryId(null)}>
            All
          </Chip>
          {data?.activityCategories.map((c) => (
            <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id === categoryId ? null : c.id)} className="shrink-0">
              <Icon name={c.icon} /> {c.name}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-52">
            <CityField countryCode={countryCode} value={city} onChange={setCity} anyLabel="Anywhere" />
          </div>
          <NativeSelect aria-label="Intention" value={intention} onChange={(e) => setIntention(e.target.value as ActivityIntention | "")} className="w-52">
            <option value="">Any intention</option>
            <option value="FRIENDSHIP">Friendship</option>
            <option value="DATING">Dating</option>
            <option value="OPEN">Open to both</option>
          </NativeSelect>
        </div>
        <div className="mt-5 space-y-8">
          {fetching && !data ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>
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
      </section>

      <Communities
        communities={data?.discoverCommunities ?? []}
        categories={data?.activityCategories ?? []}
        countryCode={countryCode}
        onChanged={() => refetch({ requestPolicy: "network-only" })}
      />
    </div>
  );
}
