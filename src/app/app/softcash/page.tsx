"use client";

import { Banknote, Crown, HandCoins, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader, SectionTitle, VerifiedTick } from "@/components/app/common";
import { OwambeBanner } from "@/components/app/owambe-banner";
import { SoftCashPicker } from "@/components/app/softcash-picker";
import { SoftCashShop } from "@/components/app/softcash-shop";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AnswerSoftCashRequestMutation, SoftCashPageQuery } from "@/graphql/documents/softcash";
import { naira, STYLE_INFO } from "@/lib/softcash";
import { cn } from "@/lib/utils";

type Row = { rank: number; amount: number; title?: string | null; profile: { id: string; displayName: string; avatarSeed: string; isPhotoVerified: boolean; photos: { id: string; url?: string | null }[] } };

function Board({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <EmptyState icon={<Crown />} title="Nobody yet" body={empty} />;
  return (
    <ol className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory">
      {rows.map((r) => (
        <li key={r.profile.id}>
          <Link href={`/app/profile/${r.profile.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas">
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full font-display font-extrabold", r.rank === 1 ? "bg-coral text-plum" : "bg-ink/8 text-ink-muted")}>{r.rank === 1 ? "👑" : r.rank}</span>
            <Avatar seed={r.profile.avatarSeed} name={r.profile.displayName} photoUrl={r.profile.photos[0]?.url} size={40} verified={r.profile.isPhotoVerified} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">
                {r.profile.displayName} <VerifiedTick verified={r.profile.isPhotoVerified} />
              </p>
              {r.title ? <p className="text-xs text-ink-muted">{r.title}</p> : null}
            </div>
            <span className="font-display font-bold text-ink">{naira(r.amount)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default function SoftCashPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: SoftCashPageQuery, requestPolicy: "cache-and-network" });
  const [answering, answer] = useMutation(AnswerSoftCashRequestMutation);
  const [picking, setPicking] = useState(false);
  // Keep the leaderboard fresh, especially during Owambe Hour.
  useEffect(() => {
    const id = setInterval(() => refetch({ requestPolicy: "network-only" }), 15_000);
    return () => clearInterval(id);
  }, [refetch]);

  async function respond(id: string, accept: boolean) {
    const res = await answer({ id, accept });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success(accept ? "Dashed! You're a legend 💸" : "Request ignored");
      refetch({ requestPolicy: "network-only" });
    }
  }
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  if (!data) return null;
  const w = data.mySoftCash;
  const broke = w.balance < 1000;

  return (
    <div className="space-y-8">
      <SoftCashPicker open={picking} onOpenChange={setPicking} />
      <OwambeBanner />
      <PageHeader eyebrow="SoftCash" title="Dash, spray, shine" description="Send SoftCash to anybody, matched or not. Your dating matches and friends show first." />

      <Card className="theme-wine wine-wash overflow-hidden p-6 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-ink/70">Your wallet</p>
        <p className="mt-1 font-display text-4xl font-extrabold text-ink sm:text-5xl">{naira(w.balance)}</p>
        {w.title ? <Badge tone="accent" className="mt-2">{w.title}</Badge> : null}
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:max-w-md">
          <p className="text-ink/80">
            Dashed out
            <span className="block font-display text-lg font-bold text-ink">{naira(w.totalSent)}</span>
          </p>
          <p className="text-ink/80">
            Received
            <span className="block font-display text-lg font-bold text-ink">{naira(w.totalReceived)}</span>
          </p>
        </div>
        <p className="mt-4 text-sm text-ink/80">
          {broke ? "Sapa don catch you! 😅 " : ""}Your wallet tops back up to {naira(w.startingAmount)} on{" "}
          {new Date(w.nextRefillAt).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" })}. Money people send you is yours to dash again.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="accent" onClick={() => setPicking(true)}>
            <HandCoins /> Find someone to dash
          </Button>
          <Button asChild variant="outline">
            <Link href="/app/matches">
              <Sparkles /> Your connections
            </Link>
          </Button>
        </div>
      </Card>

      {data.mySoftCashRequests.length ? (
        <section>
          <SectionTitle>Abeg! People are asking you 🙏</SectionTitle>
          <ul className="space-y-2">
            {data.mySoftCashRequests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-ink/10 theme-ivory p-4">
                <Avatar seed={r.from.avatarSeed} name={r.from.displayName} photoUrl={r.from.photos[0]?.url} size={44} verified={r.from.isPhotoVerified} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-ink">
                    <Link href={`/app/profile/${r.from.id}`} className="font-semibold hover:underline">{r.from.displayName}</Link> <VerifiedTick verified={r.from.isPhotoVerified} /> is asking for <strong>{naira(r.amount)}</strong>
                  </p>
                  {r.note ? <p className="truncate text-ink-muted">“{r.note}”</p> : null}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="accent" disabled={answering.fetching} onClick={() => respond(r.id, true)}>
                    Dash {r.from.gender === "MAN" ? "him" : r.from.gender === "WOMAN" ? "her" : "them"} 💸
                  </Button>
                  <Button size="sm" variant="outline" disabled={answering.fetching} onClick={() => respond(r.id, false)}>
                    Ignore
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <SectionTitle>This week&apos;s leaderboard</SectionTitle>
        <Tabs defaultValue="adored">
          <TabsList>
            <TabsTrigger value="adored">Most Adored 💖</TabsTrigger>
            <TabsTrigger value="generous">Most Generous 💸</TabsTrigger>
          </TabsList>
          <TabsContent value="adored">
            <Board rows={data.adored as Row[]} empty="Be the first to get dashed this week. Resets every Monday." />
          </TabsContent>
          <TabsContent value="generous">
            <Board rows={data.generous as Row[]} empty="Be the first to spray this week. Resets every Monday." />
          </TabsContent>
        </Tabs>
      </section>

      <SoftCashShop onSpent={() => refetch({ requestPolicy: "network-only" })} />

      <section>
        <SectionTitle>Transactions</SectionTitle>
        <Tabs defaultValue="ALL">
          <TabsList>
            <TabsTrigger value="ALL">All ({data.mySoftCashHistory.length})</TabsTrigger>
            <TabsTrigger value="RECEIVED">Money in ({data.mySoftCashHistory.filter((t) => t.direction === "RECEIVED").length})</TabsTrigger>
            <TabsTrigger value="SENT">Money out ({data.mySoftCashHistory.filter((t) => t.direction === "SENT").length})</TabsTrigger>
          </TabsList>
          {(["ALL", "RECEIVED", "SENT"] as const).map((tab) => {
            const rows = data.mySoftCashHistory.filter((t) => tab === "ALL" || t.direction === tab);
            return (
              <TabsContent key={tab} value={tab}>
                {rows.length ? (
                  <ul className="divide-y divide-ink/8 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory">
                    {rows.map((t) => (
                      <li key={t.id}>
                        <Link href={`/app/profile/${t.counterpart.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas">
                          <Avatar seed={t.counterpart.avatarSeed} name={t.counterpart.displayName} photoUrl={t.counterpart.photos[0]?.url} size={40} verified={t.counterpart.isPhotoVerified} />
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="text-ink">
                              <strong>{t.direction === "SENT" ? "You" : t.counterpart.displayName}</strong> {STYLE_INFO[t.style].verb} <strong>{t.direction === "SENT" ? t.counterpart.displayName : "you"}</strong> {STYLE_INFO[t.style].emoji}
                            </p>
                            {t.note ? <p className="truncate text-ink-muted">“{t.note}”</p> : null}
                            <p className="text-xs text-ink-muted">{new Date(t.createdAt).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
                          </div>
                          <span className={cn("font-display font-bold", t.direction === "SENT" ? "text-ink" : "text-success")}>
                            {t.direction === "SENT" ? "−" : "+"}
                            {naira(t.amount)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon={<Banknote />} title={tab === "RECEIVED" ? "No money in yet" : tab === "SENT" ? "You haven't dashed anyone yet" : "No transactions yet"} body="Tap Find someone to dash, or open anybody's profile and tap Dash SoftCash." />
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      </section>
    </div>
  );
}
