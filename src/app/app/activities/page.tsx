"use client";

import { CalendarHeart, Loader2, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ActivityCard } from "@/components/app/cards";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { CityField } from "@/components/app/location-fields";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Card, Chip, EmptyState, ErrorNotice, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ActivitiesQuery, JoinCommunityMutation, LeaveCommunityMutation } from "@/graphql/documents/connect";
import type { ActivityIntention } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

export default function ActivitiesPage() {
  const { viewer } = useShell();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [intention, setIntention] = useState<ActivityIntention | "">("");
  const filter = { categoryId, city: city || null, intention: intention || null };
  const [{ data, fetching, error }, refetch] = useQuery({ query: ActivitiesQuery, variables: { filter } });
  const [joinState, join] = useMutation(JoinCommunityMutation);
  const [, leave] = useMutation(LeaveCommunityMutation);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Activities"
        title="Meet people by doing things you love"
        description="Join an activity or host your own. Hosts approve every guest, and listings show an area, never an exact address."
        actions={
          <Button asChild variant="accent">
            <Link href="/app/activities/new">
              <Plus /> Host an activity
            </Link>
          </Button>
        }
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
            <CityField countryCode={viewer.profile?.countryCode ?? "NG"} value={city} onChange={setCity} anyLabel="Anywhere" />
          </div>
          <NativeSelect aria-label="Intention" value={intention} onChange={(e) => setIntention(e.target.value as ActivityIntention | "")} className="w-52">
            <option value="">Any intention</option>
            <option value="FRIENDSHIP">Friendship</option>
            <option value="DATING">Dating</option>
            <option value="OPEN">Open to both</option>
          </NativeSelect>
        </div>
        <div className="mt-5">
          {fetching && !data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : data?.activities.nodes.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.activities.nodes.map((a) => (
                <ActivityCard key={a.id} activity={a} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<CalendarHeart />} title="No activities match yet" body="Try another category or city, or host the first one." action={<Button asChild variant="accent"><Link href="/app/activities/new">Host an activity</Link></Button>} />
          )}
        </div>
      </section>

      <section>
        <SectionTitle>Communities</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data?.discoverCommunities.map((c) => (
            <Card key={c.id} className="flex flex-col p-4">
              <span className={cn("grid size-10 place-items-center rounded-xl", TONE_CLASSES[c.category?.tone ?? "lavender"])}>
                <Icon name={c.category?.icon ?? "users"} className="size-5" />
              </span>
              <p className="mt-3 font-display font-bold text-plum">{c.name}</p>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-plum-muted">{c.description}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-semibold text-plum-muted">
                  <Users className="size-3.5" /> {c.memberCount} {c.city ? `· ${c.city}` : ""}
                </span>
                <Button
                  size="sm"
                  variant={c.isMember ? "outline" : "soft"}
                  disabled={joinState.fetching}
                  onClick={async () => {
                    const res = c.isMember ? await leave({ communityId: c.id }) : await join({ communityId: c.id });
                    if (res.error) toast.error(errorMessage(res.error));
                  }}
                >
                  {joinState.fetching ? <Loader2 className="animate-spin" /> : null}
                  {c.isMember ? "Joined" : "Join"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
