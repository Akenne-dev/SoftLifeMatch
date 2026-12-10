"use client";

import { Briefcase, CalendarDays, Heart, Info, MapPin, Sparkles, Users, X } from "lucide-react";
import { VerifiedTick } from "@/components/app/common";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Badge } from "@/components/ui/primitives";
import { ProfileArt } from "@/components/ui/profile-art";
import type { ActivityCardFieldsFragment, ConnectionMode, DiscoveryCardFieldsFragment } from "@/graphql/generated/graphql";
import { ENERGY_LEVELS } from "@/lib/constants";
import { frameClass } from "@/lib/softcash";
import { cn, formatDateTime } from "@/lib/utils";
import { sized } from "@/lib/media";
import { IntentionBadges, TrustBadges } from "./common";

export function DiscoveryCardView({
  card,
  onLike,
  onPass,
  onExplain,
  busy,
  compact,
}: {
  card: DiscoveryCardFieldsFragment;
  onLike?: (mode: ConnectionMode) => void;
  onPass?: () => void;
  onExplain?: () => void;
  busy?: boolean;
  compact?: boolean;
}) {
  const p = card.profile;
  const prompt = p.prompts[0];
  return (
    <article className="overflow-hidden rounded-[var(--radius-panel)] border border-ink/8 theme-ivory shadow-soft" aria-label={`${p.displayName}'s profile`}>
      <Link href={`/app/profile/${p.id}`} className="relative block">
        <ProfileArt seed={p.avatarSeed} name={p.displayName} photoUrl={p.photos[0]?.url} className={cn("w-full text-5xl", compact ? "aspect-[4/3]" : "aspect-[4/5]")} rounded="rounded-none" />
        {p.frame ? <span aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-none ring-inset", frameClass(p.frame).replace("ring-4", "ring-8"))} /> : null}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-5 pt-20 text-white">
          <p className="font-display text-2xl font-extrabold">
            {p.displayName}
            {p.age ? `, ${p.age}` : ""} <VerifiedTick verified={p.isPhotoVerified} />
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-white/85">
            {p.city ? (
              <span className="flex items-center gap-1">
                <MapPin className="size-3.5" /> {p.city}
              </span>
            ) : null}
            {p.occupation ? (
              <span className="flex items-center gap-1">
                <Briefcase className="size-3.5" /> {p.occupation}
              </span>
            ) : null}
            {p.lastActiveLabel ? <span className="text-[#93e4c0]">● {p.lastActiveLabel}</span> : null}
          </p>
        </div>
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <TrustBadges verified={p.isPhotoVerified} />
          {p.mood ? <span className="rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">{p.mood}</span> : null}
        </div>
        <span className="absolute right-3 top-3 rounded-full bg-surface/90 px-2.5 py-1 text-xs font-bold text-ink">{card.strength}</span>
      </Link>
      <div className="space-y-4 p-5">
        <IntentionBadges intentions={p.intentions} energy={p.energyLevels} />
        {card.reasons.length ? (
          <ul className="space-y-1.5" aria-label="Why you're seeing this profile">
            {card.reasons.map((r) => (
              <li key={r.label} className="flex items-start gap-2 text-sm text-ink">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-accent-ink" /> {r.label}
              </li>
            ))}
          </ul>
        ) : null}
        {!compact && p.bio ? <p className="line-clamp-3 text-sm text-ink-muted">{p.bio}</p> : null}
        {!compact && prompt ? (
          <div className="rounded-2xl bg-canvas p-4">
            <p className="text-xs font-bold text-ink-muted">{prompt.prompt}</p>
            <p className="mt-1 font-display font-semibold text-ink">{prompt.answer}</p>
          </div>
        ) : null}
        {!compact && p.energyLevels.length ? (
          <p className="text-xs text-ink-muted">
            Connection energy: <span className="font-semibold text-ink">{p.energyLevels.map((l) => ENERGY_LEVELS[l - 1]?.label).join(" · ")}</span>
          </p>
        ) : null}
        {onLike || onPass ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onPass ? (
              <Button variant="outline" size="icon" onClick={onPass} disabled={busy} aria-label={`Pass on ${p.displayName}`}>
                <X />
              </Button>
            ) : null}
            {onExplain ? (
              <Button variant="ghost" size="icon" onClick={onExplain} aria-label="Why we matched you">
                <Info />
              </Button>
            ) : null}
            <div className="ml-auto flex flex-wrap gap-2">
              {card.availableModes.includes("FRIENDSHIP") && onLike ? (
                <Button variant={card.availableModes.length > 1 ? "soft" : "accent"} onClick={() => onLike("FRIENDSHIP")} disabled={busy} data-mode="FRIENDSHIP">
                  <Users /> Be friends
                </Button>
              ) : null}
              {card.availableModes.includes("DATING") && onLike ? (
                <Button variant="accent" onClick={() => onLike("DATING")} disabled={busy} data-mode="DATING">
                  <Heart /> Interested
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}

const INTENTION_LABEL = { FRIENDSHIP: "Friendship", DATING: "Dating", OPEN: "Open to both" } as const;

export function ActivityCard({ activity, className }: { activity: ActivityCardFieldsFragment; className?: string }) {
  const a = activity;
  const tone = TONE_CLASSES[a.category.tone] ?? TONE_CLASSES.lavender;
  const cta = a.isHost || a.isParticipant ? "View activity" : a.myRequestStatus === "PENDING" ? "Request sent" : a.status === "FULL" ? "See details" : "Request to join";
  return (
    <Link href={`/app/activities/${a.id}`} className={cn("group flex flex-col overflow-hidden rounded-3xl border border-ink/8 theme-ivory shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift", className)}>
      <div className={cn("relative flex h-36 items-center justify-center overflow-hidden", !a.imageUrl && tone)}>
        {a.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser
          <img src={sized(a.imageUrl, 400)} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <Icon name={a.category.icon} className="size-10 transition group-hover:scale-110" />
        )}
        {a.imageUrl ? <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" /> : null}
        <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-0.5 text-xs font-bold text-ink">
          <Icon name={a.category.icon} className="size-3.5" /> {a.category.name}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-surface/90 px-2.5 py-0.5 text-xs font-bold text-ink">{INTENTION_LABEL[a.intention]}</span>
        {a.externalEvent ? <span className="absolute bottom-3 right-3 rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-bold text-white">Go together</span> : null}
        {/* Only the host receives requests, so only the host ever sees this. */}
        {a.pendingRequests.length && (a.status === "OPEN" || a.status === "FULL") ? (
          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-unread px-2.5 py-1 text-xs font-bold text-white shadow-soft">
            <span className="size-2 rounded-full bg-white" aria-hidden />
            {a.pendingRequests.length === 1 ? "1 wants to join" : `${a.pendingRequests.length} want to join`}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-lg font-extrabold leading-snug text-ink">{a.title}</h3>
        {a.externalEvent ? <p className="mt-0.5 truncate text-xs font-semibold text-accent-ink">Going to {a.externalEvent.title}</p> : null}
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
          <CalendarDays className="size-4 shrink-0" /> {formatDateTime(a.startsAt)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
          <MapPin className="size-4 shrink-0" /> <span className="truncate">{a.areaLabel}, {a.city}</span>
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">
            {a.participantCount} going · {a.spotsLeft > 0 ? `${a.spotsLeft} spots left` : "Full"}
          </span>
          {a.isHost ? <Badge tone="plum">Hosting</Badge> : a.isParticipant ? <Badge tone="mint">Going</Badge> : a.myRequestStatus === "PENDING" ? <Badge tone="warning">Requested</Badge> : a.status === "CANCELLED" ? <Badge tone="danger">Cancelled</Badge> : null}
        </div>
        <span className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-accent-strong px-4 py-2 text-sm font-bold text-white">{cta} →</span>
      </div>
    </Link>
  );
}
