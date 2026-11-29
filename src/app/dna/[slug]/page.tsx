"use client";

import { Dna } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "urql";
import { Logo } from "@/components/marketing/logo";
import { Providers } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { Badge, Progress, Skeleton } from "@/components/ui/primitives";
import { PublicLoveDnaQuery } from "@/graphql/documents/engage";
import { LOVE_LANGUAGE_LABEL } from "@/lib/constants";

function Card() {
  const { slug } = useParams<{ slug: string }>();
  const [{ data, fetching }] = useQuery({ query: PublicLoveDnaQuery, variables: { slug } });
  if (fetching && !data) return <Skeleton className="h-96 w-full max-w-md" />;
  const card = data?.publicLoveDna;
  if (!card) {
    return (
      <div className="text-center">
        <p className="font-display text-2xl font-bold text-plum">This Love DNA card isn&apos;t shared</p>
        <p className="mt-2 text-plum-muted">The owner may have turned off public sharing.</p>
      </div>
    );
  }
  const r = card.result;
  return (
    <article className="w-full max-w-md overflow-hidden rounded-[var(--radius-panel)] bg-white shadow-lift" data-mode="DATING">
      <div className="bg-accent-gradient p-8 text-center">
        <ProfileArt seed={card.avatarSeed} name={card.displayName} className="mx-auto size-20 text-xl" rounded="rounded-full" />
        <p className="mt-4 text-sm font-bold uppercase tracking-wider text-plum/70">{card.displayName}&apos;s Love DNA</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold text-plum">{r.title}</h1>
        <p className="mt-2 italic text-plum/80">“{r.tagline}”</p>
      </div>
      <div className="space-y-4 p-6">
        {[...r.dimensions]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((d) => (
            <div key={d.key}>
              <div className="flex justify-between text-sm font-semibold text-plum">
                <span>{d.label}</span>
                <span>{d.score}</span>
              </div>
              <Progress value={d.score} className="mt-1" label={d.label} />
            </div>
          ))}
        <div className="flex flex-wrap gap-2">
          {r.loveLanguages.map((l) => (
            <Badge key={l} tone="coral">
              {LOVE_LANGUAGE_LABEL[l] ?? l}
            </Badge>
          ))}
        </div>
        <p className="text-xs text-plum-muted">A playful self-description from SoftLifeMatch&apos;s Love DNA quiz, not a psychological assessment.</p>
      </div>
    </article>
  );
}

export default function PublicDnaPage() {
  return (
    <Providers>
      <div className="flex min-h-dvh flex-col items-center gap-8 bg-cream px-5 py-10">
        <Link href="/" aria-label="SoftLifeMatch home">
          <Logo />
        </Link>
        <Suspense fallback={<Skeleton className="h-96 w-full max-w-md" />}>
          <Card />
        </Suspense>
        <Button asChild variant="coral">
          <Link href="/signup">
            <Dna /> Discover your own Love DNA
          </Link>
        </Button>
      </div>
    </Providers>
  );
}
