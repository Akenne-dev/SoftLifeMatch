"use client";

import { Gift, Loader2, Lock, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { GiftPicker } from "@/components/app/gift-picker";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, NativeSelect, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ClaimWeeklyGiftsMutation, GiftsQuery } from "@/graphql/documents/engage";
import { giftStock, leftLabel } from "@/lib/gifts";
import type { GiftCategory } from "@/graphql/generated/graphql";
import { cn, timeAgo } from "@/lib/utils";

const CATEGORY_LABEL: Record<GiftCategory, string> = { FREE: "Free gifts", FRIENDSHIP: "Friendship", ACTIVITY: "Activity invitations", PREMIUM: "Premium" };

export default function GiftsPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: GiftsQuery });
  const [claimState, claim] = useMutation(ClaimWeeklyGiftsMutation);
  const [recipientId, setRecipientId] = useState("");
  const [picker, setPicker] = useState(false);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  if (!data) return null;
  const inv = data.myGiftInventory;
  const recipient = data.myMatches.nodes.find((m) => m.otherProfile?.id === recipientId);
  const categories = (["FREE", "FRIENDSHIP", "ACTIVITY", "PREMIUM"] as GiftCategory[]).map((c) => ({ c, gifts: data.giftCatalogue.filter((g) => g.category === c) }));
  const received = data.giftHistory.nodes.filter((g) => g.direction === "RECEIVED");
  const sent = data.giftHistory.nodes.filter((g) => g.direction === "SENT");

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Gifts" title="Little gestures, big smiles" description="Free gifts refresh every week. Nobody ever needs to buy anything to get noticed or to message someone." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="p-6">
          <Sparkles className="size-8 text-ink" />
          <p className="mt-3 font-display text-2xl font-extrabold text-ink">Weekly free gifts</p>
          <p className="mt-1 text-ink/80">{inv.weeklyAllowanceTotal} gifts every week: roses, hugs, coffees, bestie badges and more.</p>
          {inv.canClaimWeekly ? (
            <Button
              className="mt-4"
              disabled={claimState.fetching}
              onClick={async () => {
                const res = await claim({});
                if (res.error) toast.error(errorMessage(res.error));
                else {
                  toast.success("Gifts added to your collection");
                  refetch({ requestPolicy: "network-only" });
                }
              }}
            >
              {claimState.fetching ? <Loader2 className="animate-spin" /> : <Gift />} Claim this week&apos;s gifts
            </Button>
          ) : (
            <p className="mt-4 text-sm font-semibold text-ink">Claimed! Next refresh {new Date(inv.nextClaimAt).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" })}.</p>
          )}
        </Card>
        <Card className="p-6">
          <p className="font-display text-lg font-bold text-ink">Send a gift</p>
          <p className="text-sm text-ink-muted">Choose one of your connections. Romantic gifts only work with dating matches.</p>
          <div className="mt-4 flex gap-2">
            <NativeSelect aria-label="Recipient" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
              <option value="">Choose a connection…</option>
              {data.myMatches.nodes.map((m) =>
                m.otherProfile ? (
                  <option key={m.id} value={m.otherProfile.id}>
                    {m.otherProfile.displayName}{m.otherProfile.isPhotoVerified ? " ✔" : ""} ({m.mode === "DATING" ? "dating" : "friends"})
                  </option>
                ) : null,
              )}
            </NativeSelect>
            <Button variant="accent" disabled={!recipient} onClick={() => setPicker(true)}>
              <Send /> Choose gift
            </Button>
          </div>
          <p className="mt-4 text-sm font-semibold text-ink">Your collection</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {giftStock(data.giftCatalogue, inv.items).map(({ gift, quantity }) => (
              <span key={gift.id} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", quantity ? TONE_CLASSES[gift.tone] : "bg-ink/8 text-ink-muted")}>
                <span aria-hidden className={cn("text-lg leading-none", !quantity && "opacity-50 grayscale")}>
                  {gift.icon}
                </span>{" "}
                {gift.name} · {leftLabel(quantity)}
              </span>
            ))}
          </div>
          {!inv.canClaimWeekly && giftStock(data.giftCatalogue, inv.items).some((i) => !i.quantity) ? (
            <p className="mt-2 text-sm text-ink-muted">
              Used-up gifts come back on {new Date(inv.nextClaimAt).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" })}, when you can claim again.
            </p>
          ) : null}
        </Card>
      </div>

      <section aria-labelledby="received-title">
        <SectionTitle>
          <span id="received-title">Gifts you&apos;ve received</span>
        </SectionTitle>
        {inv.received.length ? (
          <ul className="flex flex-wrap gap-2">
            {inv.received.map((r) => (
              <li key={r.gift.id} className="theme-ivory flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink">
                <span aria-hidden className="text-2xl leading-none">
                  {r.gift.icon}
                </span>{" "}
                {r.gift.name} × {r.count}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Nothing yet. Gifts people send you are collected here.</p>
        )}
      </section>

      <section>
        <SectionTitle>Gift catalogue</SectionTitle>
        <div className="space-y-6">
          {categories.map(({ c, gifts }) => (
            <div key={c}>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-ink-muted">
                {CATEGORY_LABEL[c]} {c === "PREMIUM" ? <Badge tone="warning">Launching with secure payments</Badge> : null}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {gifts.map((g) => (
                  <div key={g.id} className={cn("rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft", !g.available && "opacity-75")}>
                    <span className={cn("grid size-12 place-items-center rounded-2xl", TONE_CLASSES[g.tone])}>
                      <span aria-hidden className="text-3xl leading-none">{g.icon}</span>
                    </span>
                    <p className="mt-2 font-display font-bold text-ink">{g.name}</p>
                    <p className="line-clamp-2 text-xs text-ink-muted">{g.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {g.audience === "ROMANTIC" ? <Badge tone="coral">Romantic · dating only</Badge> : g.audience === "FRIENDLY" ? <Badge tone="mint">Friends only</Badge> : <Badge tone="neutral">For anyone</Badge>}
                      {g.isPremium ? (
                        <Badge tone="warning">
                          <Lock /> {g.priceLabel}
                        </Badge>
                      ) : g.weeklyAllowance ? (
                        <Badge tone="mint">{g.weeklyAllowance}/week free</Badge>
                      ) : null}
                    </div>
                    {g.availabilityNote ? <p className="mt-1 text-[11px] text-ink-muted">{g.availabilityNote}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>History</SectionTitle>
        <Tabs defaultValue="received">
          <TabsList>
            <TabsTrigger value="received">Received ({received.length})</TabsTrigger>
            <TabsTrigger value="sent">Sent ({sent.length})</TabsTrigger>
          </TabsList>
          {(["received", "sent"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="mt-4">
              {(tab === "received" ? received : sent).length === 0 ? (
                <EmptyState icon={<Gift />} title={tab === "received" ? "No gifts yet" : "You haven't sent any gifts"} />
              ) : (
                <ul className="space-y-2">
                  {(tab === "received" ? received : sent).map((g) => (
                    <li key={g.id} className="flex flex-wrap items-center gap-3 rounded-2xl theme-ivory p-3 shadow-soft">
                      <span className={cn("grid size-11 place-items-center rounded-xl", TONE_CLASSES[g.gift.tone])}>
                        <span aria-hidden className="text-2xl leading-none">{g.gift.icon}</span>
                      </span>
                      {g.counterpart ? <Avatar seed={g.counterpart.avatarSeed} name={g.counterpart.displayName} photoUrl={g.counterpart.photos[0]?.url} size={32} verified={g.counterpart.isPhotoVerified} href={`/app/profile/${g.counterpart.id}`} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">
                          {tab === "received" ? `${g.counterpart?.displayName ?? "Someone"} sent you ${g.gift.name}` : `You sent ${g.counterpart?.displayName ?? "someone"} ${g.gift.name}`}
                        </p>
                        {g.message ? <p className="truncate text-xs text-ink-muted">“{g.message}”</p> : null}
                      </div>
                      <span className="text-xs text-ink-muted">{timeAgo(g.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </section>

      {recipient?.otherProfile ? <GiftPicker open={picker} onOpenChange={(o) => { setPicker(o); if (!o) refetch({ requestPolicy: "network-only" }); }} recipient={{ id: recipient.otherProfile.id, name: recipient.otherProfile.displayName }} mode={recipient.mode} /> : null}
    </div>
  );
}
