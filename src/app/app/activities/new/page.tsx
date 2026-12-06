"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "urql";
import { ActivityForm, type ActivityPrefill } from "@/components/app/activity-form";
import { ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { PublicEventDetailQuery } from "@/graphql/documents/events";

const hoursFromNow = (h: number) => Date.now() + h * 3_600_000;

/** With ?event=<id> this is a Go Together plan for a public event, with the form already filled in from it. */
function GoTogether({ eventId }: { eventId: string }) {
  const [{ data, fetching }] = useQuery({ query: PublicEventDetailQuery, variables: { id: eventId } });
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const e = data?.publicEvent;
  if (!e) return <ErrorNotice message="That event isn't available any more." />;
  const starts = new Date(e.startsAt);
  // Meet an hour before the event starts, unless that has passed.
  const meet = new Date(Math.max(starts.getTime() - 3_600_000, hoursFromNow(2)));
  const prefill: ActivityPrefill = {
    categoryId: e.category?.id,
    title: `Going to ${e.title}`.slice(0, 80),
    startsAt: meet.toISOString(),
    areaLabel: e.venueName ?? e.areaLabel ?? "",
    city: e.city,
    description: "",
  };
  return <ActivityForm key={e.id} prefill={prefill} event={{ id: e.id, title: e.title }} />;
}

function Page() {
  const eventId = useSearchParams().get("event");
  return eventId ? <GoTogether eventId={eventId} /> : <ActivityForm />;
}

export default function NewActivityPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[60vh]" />}>
      <Page />
    </Suspense>
  );
}
