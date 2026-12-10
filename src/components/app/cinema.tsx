"use client";

import { CalendarPlus, Film, MapPin, Ticket } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "urql";
import { SectionTitle } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { EventCitiesQuery, NowShowingQuery } from "@/graphql/documents/events";

const search = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const map = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Films in cinemas now, with showtimes and cinemas for any city, and a one-tap movie night plan. */
export function Cinema({ myCity, movieCategoryId }: { myCity: string; movieCategoryId: string | null }) {
  const [{ data: cityData }] = useQuery({ query: EventCitiesQuery });
  const [{ data, fetching }] = useQuery({ query: NowShowingQuery });
  const cities = cityData?.eventCities ?? [];
  const [city, setCity] = useState<string | null>(null);
  const chosen = city ?? (cities.find((c) => c.name.toLowerCase() === myCity.toLowerCase())?.name ?? "");
  const where = chosen ? `${chosen}, Nigeria` : "Nigeria";
  const movies = data?.nowShowing ?? [];
  const plan = (title: string) => {
    const q = new URLSearchParams({ movie: title, ...(chosen ? { city: chosen } : {}), ...(movieCategoryId ? { category: movieCategoryId } : {}) });
    return `/app/activities/new?${q.toString()}`;
  };

  return (
    <div className="space-y-5">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <NativeSelect aria-label="Cinema city" value={chosen} onChange={(e) => setCity(e.target.value)} className="sm:w-56">
          <option value="">All of Nigeria</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.name}>
              {c.name}
              {c.state && c.state !== c.name ? `, ${c.state}` : ""}
            </option>
          ))}
        </NativeSelect>
        <div className="flex flex-1 flex-wrap gap-2 sm:justify-end">
          <Button asChild variant="accent">
            <a href={map(`cinemas in ${where}`)} target="_blank" rel="noopener noreferrer">
              <MapPin /> Find cinemas
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={search(`cinema showtimes today in ${where}`)} target="_blank" rel="noopener noreferrer">
              <Ticket /> Today&apos;s showtimes
            </a>
          </Button>
        </div>
      </Card>

      {fetching && !data ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />
          ))}
        </div>
      ) : movies.length === 0 ? (
        <EmptyState
          icon={<Film />}
          title={`Movies in ${chosen || "Nigeria"}`}
          body="The film list isn't available right now. Use the buttons above to see cinemas and today's showtimes."
          action={
            <Button asChild variant="accent">
              <Link href={plan("pick a film together")}>
                <CalendarPlus /> Plan a movie night
              </Link>
            </Button>
          }
        />
      ) : (
        <div>
          <SectionTitle>In cinemas now</SectionTitle>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
            {movies.map((m) => (
              <li key={m.id} className="theme-ivory flex flex-col overflow-hidden rounded-2xl border border-ink/8 shadow-soft">
                <div className="grid aspect-[2/3] place-items-center bg-ink/6">
                  {m.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- TMDB already serves a sized poster
                    <img src={m.posterUrl} alt={`Poster for ${m.title}`} loading="lazy" decoding="async" className="size-full object-cover" />
                  ) : (
                    <Film className="size-8 text-ink-muted" />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <h3 className="line-clamp-2 text-sm font-bold text-ink" title={m.overview ?? undefined}>
                    {m.title}
                  </h3>
                  <a href={search(`${m.title} showtimes ${where}`)} target="_blank" rel="noopener noreferrer" className="mt-auto text-xs font-semibold text-accent-ink hover:underline">
                    Showtimes
                  </a>
                  <Button asChild size="sm" variant="outline">
                    <Link href={plan(m.title)}>Movie night</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">Film information from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Which cinemas show a film, and when, can differ by city.</p>
        </div>
      )}
    </div>
  );
}
