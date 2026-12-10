import { CalendarDays, ExternalLink, MapPin, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import type { PublicEventCardFieldsFragment } from "@/graphql/generated/graphql";
import { cn, formatDateTime } from "@/lib/utils";
import { sized } from "@/lib/media";

/** A real-world event. SoftLifeMatch doesn't organise it or sell its tickets: the buttons open the organiser's own page. */
export function EventCard({ event, className }: { event: PublicEventCardFieldsFragment; className?: string }) {
  const e = event;
  const tone = TONE_CLASSES[e.category?.tone ?? "lavender"] ?? TONE_CLASSES.lavender;
  const place = [e.venueName ?? e.areaLabel, e.city].filter(Boolean).join(", ");
  return (
    <article aria-label={e.title} className={cn("flex min-w-0 flex-col overflow-hidden rounded-3xl border border-ink/8 theme-ivory shadow-soft", className)}>
      <Link href={`/app/events/${e.id}`} className={cn("relative block h-40 overflow-hidden", !e.imageUrl && tone)}>
        {e.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- flyers come from the organiser's own host
          <img src={sized(e.imageUrl, 400)} alt={`Flyer for ${e.title}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center">
            <Icon name={e.category?.icon ?? "calendar-heart"} className="size-12 opacity-80" />
          </span>
        )}
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {e.category ? <span className="rounded-full bg-surface/90 px-2.5 py-0.5 text-xs font-bold text-ink">{e.category.name}</span> : null}
          {e.priceLabel ? <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-bold text-white">{e.priceLabel}</span> : null}
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-lg font-extrabold leading-snug text-ink">
          <Link href={`/app/events/${e.id}`} className="hover:underline">
            {e.title}
          </Link>
        </h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
          <CalendarDays className="size-4 shrink-0" /> {formatDateTime(e.startsAt)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
          <MapPin className="size-4 shrink-0" /> <span className="truncate">{place}</span>
        </p>
        <p className="mt-1 text-xs text-ink-muted">{e.organiserName ? `By ${e.organiserName} · ` : ""}{e.sourceLabel}</p>
        {e.planCount > 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-accent-ink">
            <Users className="size-3.5" /> {e.planCount} {e.planCount === 1 ? "group" : "groups"} going together
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <Button asChild size="sm" variant="primary">
            <Link href={`/app/events/${e.id}`}>See details</Link>
          </Button>
          {e.ticketUrl || e.eventUrl ? (
            <Button asChild size="sm" variant="outline">
              <a href={(e.ticketUrl ?? e.eventUrl)!} target="_blank" rel="noopener noreferrer nofollow">
                {e.ticketUrl ? <Ticket /> : <ExternalLink />} {e.ticketUrl ? "Get tickets" : "View event"}
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
