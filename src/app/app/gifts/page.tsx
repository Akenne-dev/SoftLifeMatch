"use client";

import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, Coins, Crown, Gift, History, Loader2, Lock, Send, UserRound, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { GiftBoxArt, HeartDoodle } from "@/components/app/heart-art";
import { GiftPicker } from "@/components/app/gift-picker";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ClaimWeeklyGiftsMutation, GiftsQuery } from "@/graphql/documents/engage";
import { MySoftCashQuery } from "@/graphql/documents/softcash";
import type { GiftCategory } from "@/graphql/generated/graphql";
import { giftStock, leftLabel } from "@/lib/gifts";
import { cn, timeAgo } from "@/lib/utils";

const SECTIONS: { c: GiftCategory; title: string; pill: string; tagline: string; icon: LucideIcon }[] = [
  { c: "FREE", title: "Free gifts", pill: "Free gifts", tagline: "Great for a quick hello", icon: Gift },
  { c: "FRIENDSHIP", title: "Friendship", pill: "Friendship", tagline: "Celebrate friendship and good vibes", icon: Users },
  { c: "ACTIVITY", title: "Activity invitations", pill: "Activity invitations", tagline: "Turn a gift into a real-life (or virtual) plan", icon: CalendarDays },
  { c: "PREMIUM", title: "Premium", pill: "Premium", tagline: "Make a bigger impression", icon: Crown },
];

const nextDate = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });

function SparkRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 40" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M6 4 L10 14" />
      <path d="M16 20 L27 16" />
      <path d="M14 30 L24 34" />
    </svg>
  );
}

export default function GiftsPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: GiftsQuery });
  const [{ data: cash }] = useQuery({ query: MySoftCashQuery });
  const [claimState, claim] = useMutation(ClaimWeeklyGiftsMutation);
  const [recipientId, setRecipientId] = useState("");
  const [picker, setPicker] = useState(false);
  const [filter, setFilter] = useState<GiftCategory | "ALL">("ALL");
  const [historyTab, setHistoryTab] = useState<"RECEIVED" | "SENT">("RECEIVED");
  const [fullHistory, setFullHistory] = useState(false);
  const [openSections, setOpenSections] = useState<Set<GiftCategory>>(new Set());

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  if (!data) return null;
  const inv = data.myGiftInventory;
  const recipient = data.myMatches.nodes.find((m) => m.otherProfile?.id === recipientId);
  const stock = new Map(giftStock(data.giftCatalogue, inv.items).map((s) => [s.gift.id, s.quantity]));
  const received = data.giftHistory.nodes.filter((g) => g.direction === "RECEIVED");
  const sent = data.giftHistory.nodes.filter((g) => g.direction === "SENT");
  const history = historyTab === "RECEIVED" ? received : sent;
  const sections = SECTIONS.filter((s) => filter === "ALL" || s.c === filter).map((s) => ({ ...s, gifts: data.giftCatalogue.filter((g) => g.category === s.c) }));
  const balance = cash?.mySoftCash.balance;

  const claimWeekly = async () => {
    const res = await claim({});
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success("Gifts added to your collection");
      refetch({ requestPolicy: "network-only" });
    }
  };

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Header */}
      <header className="relative pr-28 sm:pr-64">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Gifts</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
          Little gestures,<br className="sm:hidden" /> big smiles<SparkRays className="ml-1 inline-block h-6 w-5 -translate-y-3 text-[#E9A93F] sm:h-9 sm:w-7 sm:-translate-y-5" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted sm:text-base">
          Send a virtual gift to make someone&apos;s day, start a conversation or show you care.
          <span className="hidden sm:inline"> Gifts are optional: you can connect, match and message without sending one.</span>
        </p>
        <HeartDoodle className="absolute right-48 top-2 hidden h-24 w-auto lg:block xl:right-60" />
        <GiftBoxArt className="absolute -top-3 right-0 h-28 w-auto sm:-top-8 sm:h-48 lg:right-4" />
      </header>

      {/* Weekly gifts + send */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.05fr_1fr] lg:gap-5">
        <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#8E1A3A] via-[#7A1530] to-[#5E0F25] p-5 text-white shadow-soft sm:p-6">
          <div className="relative z-10 sm:max-w-[66%]">
            <h2 className="flex items-center gap-3 whitespace-nowrap font-display text-xl font-extrabold sm:text-2xl">
              <CalendarDays aria-hidden className="size-7 shrink-0 opacity-90" /> Weekly free gifts <span aria-hidden>🎁</span>
            </h2>
            <p className="mt-2 text-sm text-white/85 sm:pl-10 sm:text-base">
              Get a fresh set of {inv.weeklyAllowanceTotal} free gifts every week<span className="hidden sm:inline">, perfect for saying hi or showing a little interest</span>.
            </p>
            {inv.canClaimWeekly ? (
              <button
                type="button"
                disabled={claimState.fetching}
                onClick={claimWeekly}
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-accent-ink shadow-soft transition hover:bg-white/90 disabled:opacity-70 sm:ml-0 sm:w-auto"
              >
                {claimState.fetching ? <Loader2 className="size-5 animate-spin" /> : <Gift className="size-5" />} Claim this week&apos;s gifts
              </button>
            ) : (
              <p className="mt-4 inline-flex rounded-full bg-white/15 px-4 py-2 text-sm font-semibold">Claimed! Next refresh {nextDate(inv.nextClaimAt)}.</p>
            )}
          </div>
          <GiftBoxArt variant="gold" rays={false} className="absolute -bottom-2 right-1 hidden h-36 w-auto sm:block xl:h-40" />
        </section>

        <section className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft sm:p-6">
          <h2 className="flex items-center gap-3 font-display text-xl font-extrabold text-accent-ink sm:text-2xl">
            <Send aria-hidden className="size-6" /> Send a gift
          </h2>
          <p className="mt-2 text-sm text-ink-muted sm:pl-9">Choose a connection, pick a gift and send a little smile their way.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Recipient</span>
              <UserRound aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
              <select
                aria-label="Recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="h-12 w-full appearance-none rounded-2xl border border-ink/15 bg-surface pl-12 pr-10 text-sm text-ink outline-none transition focus:border-accent-strong sm:text-base"
              >
                <option value="">Choose a connection…</option>
                {data.myMatches.nodes.map((m) =>
                  m.otherProfile ? (
                    <option key={m.id} value={m.otherProfile.id}>
                      {m.otherProfile.displayName}{m.otherProfile.isPhotoVerified ? " ✔" : ""} ({m.mode === "DATING" ? "dating" : "friends"})
                    </option>
                  ) : null,
                )}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
            </label>
            <Button variant="accent" size="lg" className="h-12 rounded-2xl sm:px-6" disabled={!recipient} onClick={() => setPicker(true)}>
              <Gift /> Send gift
            </Button>
          </div>
          {data.myMatches.nodes.length === 0 ? <p className="mt-3 text-sm text-ink-muted">Match with someone first, then you can send them a gift.</p> : null}
        </section>
      </div>

      {/* Received */}
      <section aria-labelledby="received-title">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="received-title" className="flex items-center gap-2 font-display text-lg sm:gap-3 sm:text-xl font-extrabold text-accent-ink sm:text-2xl">
            <Gift aria-hidden className="size-6" /> Gifts you&apos;ve received
          </h2>
          {received.length ? (
            <a href="#gift-history" className="shrink-0 whitespace-nowrap rounded-full border border-ink/15 bg-surface/70 px-4 py-1.5 text-sm font-semibold text-ink shadow-soft hover:border-accent-strong/50" onClick={() => setHistoryTab("RECEIVED")}>
              View all
            </a>
          ) : null}
        </div>
        {inv.received.length ? (
          <ul className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
            {inv.received.map((r) => (
              <li key={r.gift.id} className="flex shrink-0 items-center gap-2 rounded-full border border-ink/8 theme-ivory px-4 py-2 text-sm font-semibold text-ink shadow-soft">
                <span aria-hidden className="text-xl leading-none">{r.gift.icon}</span> {r.gift.name} ({r.count})
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Nothing yet. Gifts people send you are collected here.</p>
        )}
      </section>

      {/* Catalogue */}
      <section aria-labelledby="catalogue-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="catalogue-title" className="flex items-center gap-3 font-display text-xl font-extrabold text-accent-ink sm:text-2xl">
            <Gift aria-hidden className="size-6" /> Gift catalogue
          </h2>
          {balance != null ? (
            <span className="hidden items-center gap-2 rounded-full border border-[#E9A93F]/40 bg-notice px-4 py-1.5 text-sm font-semibold text-notice-ink sm:inline-flex">
              <Coins aria-hidden className="size-4 text-[#E9A93F]" /> My balance: {balance.toLocaleString("en-NG")} SoftCash
            </span>
          ) : null}
        </div>
        <div role="group" aria-label="Filter gifts" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {[{ c: "ALL" as const, pill: "All", short: "All" }, ...SECTIONS.map((s) => ({ c: s.c, pill: s.pill, short: s.c === "FREE" ? "Free" : s.c === "ACTIVITY" ? "Activities" : s.pill }))].map((p) => (
            <button
              key={p.c}
              type="button"
              aria-pressed={filter === p.c}
              onClick={() => setFilter(p.c)}
              className={cn(
                "h-10 shrink-0 rounded-full border px-5 text-sm font-semibold transition",
                filter === p.c ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/15 bg-surface/60 text-ink hover:border-accent-strong/50",
              )}
            >
              <span className="sm:hidden">{p.short}</span>
              <span className="hidden sm:inline">{p.pill}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-6">
            {sections.map(({ c, title, tagline, icon: Icon, gifts }) => {
              const expanded = openSections.has(c);
              return (
                <div key={c}>
                  <div className="mb-2.5 flex items-end justify-between gap-3">
                    <h3 className="flex flex-wrap items-baseline gap-x-3 font-display text-lg font-bold text-ink sm:text-xl">
                      <span className="flex items-center gap-2">
                        <Icon aria-hidden className="size-5 self-center text-accent-ink" /> {title}
                      </span>
                      <span className="w-full text-sm font-normal text-ink-muted sm:w-auto sm:text-xs">{tagline}</span>
                    </h3>
                    {gifts.length > 4 ? (
                      <button
                        type="button"
                        className="flex shrink-0 items-center gap-1 text-sm font-semibold text-ink sm:hidden"
                        onClick={() => setOpenSections((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; })}
                      >
                        {expanded ? "Show less" : "See all"} <ChevronRight aria-hidden className={cn("size-4 transition", expanded && "rotate-90")} />
                      </button>
                    ) : null}
                  </div>
                  <ul className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.6rem,1fr))] sm:gap-3">
                    {gifts.map((g, i) => {
                      const qty = stock.get(g.id) ?? 0;
                      return (
                        <li
                          key={g.id}
                          title={g.availabilityNote ?? undefined}
                          className={cn(
                            "flex flex-col items-center rounded-2xl border border-ink/8 theme-ivory p-2 text-center shadow-soft sm:items-start sm:p-3 sm:text-left",
                            !g.available && "opacity-70",
                            i >= 4 && !expanded && "max-sm:hidden",
                          )}
                        >
                          <span aria-hidden className={cn("grid size-12 place-items-center rounded-2xl text-3xl leading-none sm:size-14 sm:text-4xl sm:self-center", TONE_CLASSES[g.tone])}>{g.icon}</span>
                          <p className="mt-2 w-full truncate font-display text-xs font-bold text-ink sm:text-sm">{g.name}</p>
                          <p className="hidden line-clamp-2 text-[11px] leading-snug text-ink-muted sm:block">{g.description}</p>
                          <span className="mt-auto pt-2">
                            {g.isPremium ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-notice px-2 py-0.5 text-[11px] font-bold text-notice-ink">
                                <Lock aria-hidden className="size-3" /> {g.priceLabel ?? "Premium"}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-bold text-mint-deep">Free</span>
                            )}
                          </span>
                          {!g.isPremium && g.weeklyAllowance ? <span className="mt-1 text-[10px] font-semibold text-ink-muted">{leftLabel(qty)}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                  {c === "PREMIUM" ? <p className="mt-2 text-xs text-ink-muted">Premium gifts launch with secure payments.</p> : null}
                </div>
              );
            })}
          </div>

          {/* History */}
          <section id="gift-history" aria-labelledby="history-title" className="h-fit scroll-mt-24 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft xl:sticky xl:top-20">
            <h2 id="history-title" className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
              <History aria-hidden className="size-5" /> Gift history
            </h2>
            <div role="tablist" aria-label="Gift history" className="mt-3 grid grid-cols-2 gap-2">
              {(["RECEIVED", "SENT"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={historyTab === t}
                  onClick={() => setHistoryTab(t)}
                  className={cn("h-9 rounded-full text-sm font-semibold transition", historyTab === t ? "bg-accent-strong text-white" : "bg-ink/5 text-ink hover:bg-ink/10")}
                >
                  {t === "RECEIVED" ? `Received (${received.length})` : `Sent (${sent.length})`}
                </button>
              ))}
            </div>
            {history.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-muted">{historyTab === "RECEIVED" ? "No gifts yet." : "You haven't sent any gifts."}</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/8">
                {(fullHistory ? history : history.slice(0, 5)).map((g) => (
                  <li key={g.id} className="flex items-center gap-3 py-2.5">
                    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full text-2xl leading-none", TONE_CLASSES[g.gift.tone])}>{g.gift.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">
                        {historyTab === "RECEIVED" ? (
                          <><b className="font-bold">{g.counterpart?.displayName ?? "Someone"}</b> sent you a <b className="font-bold">{g.gift.name}</b></>
                        ) : (
                          <>You sent <b className="font-bold">{g.counterpart?.displayName ?? "someone"}</b> a <b className="font-bold">{g.gift.name}</b></>
                        )}
                      </p>
                      {g.message ? <p className="truncate text-xs text-ink-muted">“{g.message}”</p> : null}
                    </div>
                    <span className="shrink-0 text-xs text-ink-muted">{timeAgo(g.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            {history.length > 5 ? (
              <button type="button" onClick={() => setFullHistory((v) => !v)} className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-ink/15 text-sm font-semibold text-ink hover:border-accent-strong/50">
                {fullHistory ? "Show less" : "View full history"} <ArrowRight aria-hidden className="size-4" />
              </button>
            ) : null}
          </section>
        </div>
      </section>

      {recipient?.otherProfile ? <GiftPicker open={picker} onOpenChange={(o) => { setPicker(o); if (!o) refetch({ requestPolicy: "network-only" }); }} recipient={{ id: recipient.otherProfile.id, name: recipient.otherProfile.displayName }} mode={recipient.mode} /> : null}
    </div>
  );
}
