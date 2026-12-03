"use client";

import { VerifiedTick } from "@/components/app/common";
import { Search, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "urql";
import { CityField } from "@/components/app/location-fields";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { EmptyState, ErrorNotice, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { SearchMembersQuery } from "@/graphql/documents/connect";

const PAGE = 24;

/** Browse or search every member, whatever your preferences. */
export function MemberSearch({ countryCode }: { countryCode: string }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [city, setCity] = useState("");
  const [limit, setLimit] = useState(PAGE);
  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const [{ data, fetching, error }, refetch] = useQuery({ query: SearchMembersQuery, variables: { search: term || null, city: city || null, first: limit }, requestPolicy: "cache-and-network" });
  const members = data?.searchMembers.nodes ?? [];

  return (
    <section aria-label="All members" className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.6fr_1fr] sm:items-end">
        <Field label="Search by name">{(p) => <Input {...p} type="search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a name…" />}</Field>
        <CityField countryCode={countryCode} value={city} onChange={setCity} anyLabel="Anywhere" />
      </div>
      {error ? (
        <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />
      ) : fetching && !data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
      ) : members.length === 0 ? (
        <EmptyState icon={term || city ? <Search /> : <Users />} title={term || city ? "Nobody matches that search" : "No other members yet"} body={term || city ? "Try another name or place." : "People appear here once they finish signing up."} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {members.map((m) => (
            <li key={m.id}>
              <Link href={`/app/profile/${m.id}`} className="theme-ivory block h-full overflow-hidden rounded-[var(--radius-card)] border border-ink/10 transition hover:-translate-y-0.5">
                <ProfileArt seed={m.avatarSeed} name={m.displayName} photoUrl={m.photos[0]?.url} className="aspect-[3/4] w-full text-3xl" rounded="rounded-none" />
                <span className="block p-3">
                  <span className="block truncate font-display font-bold text-ink">
                    {m.displayName}
                    {m.age ? `, ${m.age}` : ""} <VerifiedTick verified={m.isPhotoVerified} />
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{m.city ?? "Location hidden"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data?.searchMembers.hasMore ? (
        <div className="text-center">
          <Button variant="outline" disabled={fetching} onClick={() => setLimit((n) => n + PAGE)}>
            Show more
          </Button>
        </div>
      ) : null}
    </section>
  );
}
