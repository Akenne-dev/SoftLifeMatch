"use client";

import { Heart, Info, MapPin, Sparkles, Users, X } from "lucide-react";
import Link from "next/link";
import { IntentionBadges, VerifiedTick } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ProfileArt } from "@/components/ui/profile-art";
import type { ConnectionMode, DiscoveryCardFieldsFragment } from "@/graphql/generated/graphql";
import { frameClass } from "@/lib/softcash";
import { cn } from "@/lib/utils";

/**
 * A person picked for you, shown as a photo card. Same actions as always: like in the mode that
 * fits, pass, and see why they were suggested. `layout="wide"` is the phone version (photo on the left).
 */
export function DiscoverPersonCard({
  card,
  layout = "tile",
  onLike,
  onPass,
  onExplain,
  busy,
}: {
  card: DiscoveryCardFieldsFragment;
  layout?: "tile" | "wide";
  onLike: (mode: ConnectionMode) => void;
  onPass: () => void;
  onExplain: () => void;
  busy?: boolean;
}) {
  const p = card.profile;
  const quickMode = card.availableModes.includes(card.mode) ? card.mode : card.availableModes[0];
  const interests = (card.sharedInterests.length ? card.sharedInterests : p.interests).slice(0, 2);
  const reasons = card.reasons.slice(0, 2);
  const wide = layout === "wide";

  const photo = (
    <Link href={`/app/profile/${p.id}`} className={cn("relative block shrink-0 overflow-hidden", wide ? "w-32 self-start rounded-2xl" : "rounded-t-3xl", frameClass(p.frame))}>
      <ProfileArt seed={p.avatarSeed} name={p.displayName} photoUrl={p.photos[0]?.url} width={wide ? 440 : 360} className={cn("w-full text-4xl", wide ? "aspect-[3/4]" : "aspect-[5/4]")} rounded="rounded-none" />
    </Link>
  );

  return (
    <article aria-label={`${p.displayName}'s profile`} className="relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-ink/8 theme-ivory shadow-soft">
      <div className={cn(wide ? "flex gap-3 p-3" : "contents")}>
        {photo}
        {!wide ? (
          <>
            <button type="button" onClick={onPass} disabled={busy} aria-label={`Pass on ${p.displayName}`} className="absolute left-3 top-3 grid size-9 place-items-center rounded-full bg-surface/90 text-ink shadow-soft backdrop-blur transition hover:scale-105 disabled:opacity-60">
              <X className="size-4" />
            </button>
            {quickMode ? (
              <button type="button" onClick={() => onLike(quickMode)} disabled={busy} aria-label={`Like ${p.displayName}`} className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-surface/90 text-accent-strong shadow-soft backdrop-blur transition hover:scale-105 disabled:opacity-60">
                <Heart className="size-[18px]" />
              </button>
            ) : null}
          </>
        ) : null}
        <div className={cn("min-w-0 flex-1", wide ? "" : "px-4 pt-3.5")}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-lg font-extrabold leading-tight text-ink">
              {p.displayName}
              {p.age ? `, ${p.age}` : ""} <VerifiedTick verified={p.isPhotoVerified} />
            </p>
            {wide && quickMode ? (
              <button type="button" onClick={() => onLike(quickMode)} disabled={busy} aria-label={`Like ${p.displayName}`} className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong disabled:opacity-60">
                <Heart className="size-[18px]" />
              </button>
            ) : null}
          </div>
          {p.city ? (
            <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-muted">
              <MapPin className="size-3.5 shrink-0" /> <span className="truncate">{p.city}</span>
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <IntentionBadges intentions={p.intentions} max={1} />
            {interests.map((i) => (
              <span key={i.id} className="inline-flex items-center gap-1 rounded-full bg-ink/6 px-2.5 py-1 text-xs font-semibold text-ink">
                <Icon name={i.icon} className="size-3.5" /> {i.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={cn("flex flex-1 flex-col gap-3", wide ? "px-3 pb-3" : "p-4 pt-3")}>
        {reasons.length ? (
          <div className="rounded-2xl bg-accent-soft/60 p-3">
            <p className="flex items-center justify-between gap-2 text-xs font-bold text-ink">
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-accent-ink" aria-hidden /> Why you might connect
              </span>
              <button type="button" onClick={onExplain} aria-label="Why we matched you" className="rounded-full p-0.5 text-ink-muted hover:text-ink">
                <Info className="size-4" />
              </button>
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
              {reasons.map((r) => (
                <li key={r.label}>{r.label}</li>
              ))}
            </ul>
          </div>
        ) : (
          <button type="button" onClick={onExplain} className="flex items-center gap-1.5 self-start text-xs font-semibold text-accent-ink hover:underline">
            <Info className="size-3.5" /> Why you might connect
          </button>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {card.availableModes.includes("FRIENDSHIP") ? (
            <Button size="sm" variant={card.availableModes.length > 1 ? "soft" : "accent"} onClick={() => onLike("FRIENDSHIP")} disabled={busy} data-mode="FRIENDSHIP">
              <Users /> Be friends
            </Button>
          ) : null}
          {card.availableModes.includes("DATING") ? (
            <Button size="sm" variant="accent" onClick={() => onLike("DATING")} disabled={busy} data-mode="DATING">
              <Heart /> Interested
            </Button>
          ) : null}
          {wide ? (
            <Button size="icon-sm" variant="outline" className="ml-auto" onClick={onPass} disabled={busy} aria-label={`Pass on ${p.displayName}`}>
              <X />
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
