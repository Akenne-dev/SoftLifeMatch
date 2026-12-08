"use client";

import { ArrowLeft, CalendarDays, ExternalLink, MapPin, Share2, ShieldCheck, Tag, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { useQuery } from "urql";
import { ActivityCard } from "@/components/app/cards";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { PublicEventDetailQuery } from "@/graphql/documents/events";
import { cn, formatDateTime } from "@/lib/utils";
import { sized } from "@/lib/media";

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const [{ data, fetching, error }, refetch] = useQuery({ query: PublicEventDetailQuery, variables: { id } });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const e = data?.publicEvent;
  if (!e)
    return <EmptyState icon={<Ticket />} title="Event not available" body="It may have been removed or it has already happened." action={<Button asChild><Link href="/app/activities">Back to activities</Link></Button>} />;
  const tone = TONE_CLASSES[e.category?.tone ?? "lavender"] ?? TONE_CLASSES.lavender;
  const cancelled = e.status === "CANCELLED";

  async function share() {
    const url = `${window.location.origin}/app/events/${e!.id}`;
    try {
      if (navigator.share) await navigator.share({ title: e!.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/app/activities">
          <ArrowLeft /> All activities
        </Link>
      </Button>

      <div className={cn("overflow-hidden rounded-[var(--radius-panel)]", !e.imageUrl && tone)}>
        {e.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- flyers come from the organiser's own host
          <img src={sized(e.imageUrl, 960)} alt={`Flyer for ${e.title}`} referrerPolicy="no-referrer" decoding="async" fetchPriority="high" className="aspect-[16/8] w-full object-cover" />
        ) : (
          <div className="grid aspect-[16/6] place-items-center">
            <Icon name={e.category?.icon ?? "calendar-heart"} className="size-16 opacity-80" />
          </div>
        )}
      </div>

      <div>
        <div className="flex flex-wrap gap-2">
          {e.category ? <Badge tone="plum">{e.category.name}</Badge> : null}
          {e.priceLabel ? <Badge tone="neutral">{e.priceLabel}</Badge> : null}
          {cancelled ? <Badge tone="danger">Cancelled</Badge> : null}
          {e.hidden ? <Badge tone="warning">Hidden from members</Badge> : null}
        </div>
        <h1 className="page-title mt-3">{e.title}</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {e.description ? (
            <Card className="p-5">
              <h2 className="font-display font-bold text-ink">About this event</h2>
              <p className="mt-2 whitespace-pre-line break-words text-ink/90">{e.description}</p>
            </Card>
          ) : null}

          <section aria-labelledby="together-title" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="together-title" className="font-display text-xl font-extrabold text-ink">
                  Find your people for this event
                </h2>
                <p className="text-sm text-ink-muted">Go together with other SoftLifeMatch members. Each group has its own host, and joining is always your choice.</p>
              </div>
              {!cancelled ? (
                <Button asChild variant="accent">
                  <Link href={`/app/activities/new?event=${e.id}`}>
                    <Users /> Find people to go with
                  </Link>
                </Button>
              ) : null}
            </div>
            {e.plans.length ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {e.plans.map((p) => (
                  <ActivityCard key={p.id} activity={p} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">No groups yet. Start the first one and others can ask to join. Nobody can see that you&apos;re interested until you do.</p>
            )}
            <p className="flex items-start gap-2 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" /> Going Together groups are made by members. They aren&apos;t run by the event&apos;s organiser, and SoftLifeMatch doesn&apos;t sell tickets. Meet in a busy public place first.
            </p>
          </section>
        </div>

        <aside className="space-y-4">
          <Card className="space-y-3 p-5 text-sm">
            <p className="flex items-start gap-2 text-ink">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-accent-ink" /> <span>{formatDateTime(e.startsAt)}</span>
            </p>
            <p className="flex items-start gap-2 text-ink">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent-ink" />
              <span>{[e.venueName ?? e.areaLabel, e.city, e.state && e.state !== e.city ? e.state : null].filter(Boolean).join(", ")}</span>
            </p>
            {e.priceLabel ? (
              <p className="flex items-start gap-2 text-ink">
                <Tag className="mt-0.5 size-4 shrink-0 text-accent-ink" /> <span>{e.priceLabel}</span>
              </p>
            ) : null}
            <p className="text-xs text-ink-muted">
              {e.organiserName ? `Organised by ${e.organiserName}. ` : ""}
              {e.sourceLabel}.
            </p>
            {cancelled ? (
              <p className="rounded-xl bg-danger/10 p-3 font-semibold text-danger">This event has been cancelled.</p>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                {e.ticketUrl ? (
                  <Button asChild variant="primary">
                    <a href={e.ticketUrl} target="_blank" rel="noopener noreferrer nofollow">
                      <Ticket /> Get tickets
                    </a>
                  </Button>
                ) : null}
                {e.eventUrl ? (
                  <Button asChild variant={e.ticketUrl ? "outline" : "primary"}>
                    <a href={e.eventUrl} target="_blank" rel="noopener noreferrer nofollow">
                      <ExternalLink /> View event
                    </a>
                  </Button>
                ) : null}
                {!e.ticketUrl && !e.eventUrl ? <p className="text-xs text-ink-muted">The organiser hasn&apos;t shared a link yet.</p> : null}
              </div>
            )}
            <Button variant="ghost" onClick={() => void share()}>
              <Share2 /> Share
            </Button>
          </Card>
          <p className="text-xs text-ink-muted">SoftLifeMatch lists events for discovery and doesn&apos;t organise them or sell their tickets. Details can change, so check the organiser&apos;s page before you go.</p>
        </aside>
      </div>
    </div>
  );
}
