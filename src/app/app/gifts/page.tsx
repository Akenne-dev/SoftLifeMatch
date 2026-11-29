"use client";

import { Gift, Loader2, Lock, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { GiftPicker } from "@/components/app/gift-picker";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, NativeSelect, Skeleton, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ClaimWeeklyGiftsMutation, GiftsQuery, ReceiveGiftMutation } from "@/graphql/documents/engage";
import type { GiftCategory } from "@/graphql/generated/graphql";
import { cn, timeAgo } from "@/lib/utils";

const CATEGORY_LABEL: Record<GiftCategory, string> = { FREE: "Free gifts", FRIENDSHIP: "Friendship", ACTIVITY: "Activity invitations", PREMIUM: "Premium" };

export default function GiftsPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: GiftsQuery });
  const [claimState, claim] = useMutation(ClaimWeeklyGiftsMutation);
  const [, receive] = useMutation(ReceiveGiftMutation);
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

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="bg-accent-gradient p-6">
          <Sparkles className="size-8 text-plum" />
          <p className="mt-3 font-display text-2xl font-extrabold text-plum">Weekly free gifts</p>
          <p className="mt-1 text-plum/80">{inv.weeklyAllowanceTotal} gifts every week: roses, hugs, coffees, bestie badges and more.</p>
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
            <p className="mt-4 text-sm font-semibold text-plum">Claimed! Next refresh {new Date(inv.nextClaimAt).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" })}.</p>
          )}
        </Card>
        <Card className="p-6">
          <p className="font-display text-lg font-bold text-plum">Send a gift</p>
          <p className="text-sm text-plum-muted">Choose one of your connections. Romantic gifts only work with dating matches.</p>
          <div className="mt-4 flex gap-2">
            <NativeSelect aria-label="Recipient" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
              <option value="">Choose a connection…</option>
              {data.myMatches.nodes.map((m) =>
                m.otherProfile ? (
                  <option key={m.id} value={m.otherProfile.id}>
                    {m.otherProfile.displayName} ({m.mode === "DATING" ? "dating" : "friends"})
                  </option>
                ) : null,
              )}
            </NativeSelect>
            <Button variant="accent" disabled={!recipient} onClick={() => setPicker(true)}>
              <Send /> Choose gift
            </Button>
          </div>
          <p className="mt-4 text-sm font-semibold text-plum">Your collection</p>
          {inv.items.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {inv.items.map((i) => (
                <span key={i.gift.id} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", TONE_CLASSES[i.gift.tone])}>
                  <Icon name={i.gift.icon} className="size-4" /> {i.gift.name} ×{i.quantity}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-plum-muted">Empty for now. Claim your weekly gifts.</p>
          )}
        </Card>
      </div>

      <section>
        <SectionTitle>Gift catalogue</SectionTitle>
        <div className="space-y-6">
          {categories.map(({ c, gifts }) => (
            <div key={c}>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-plum-muted">
                {CATEGORY_LABEL[c]} {c === "PREMIUM" ? <Badge tone="warning">Launching with secure payments</Badge> : null}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {gifts.map((g) => (
                  <div key={g.id} className={cn("rounded-[var(--radius-card)] border border-plum/8 bg-white p-4 shadow-soft", !g.available && "opacity-75")}>
                    <span className={cn("grid size-12 place-items-center rounded-2xl", TONE_CLASSES[g.tone])}>
                      <Icon name={g.icon} className="size-6" />
                    </span>
                    <p className="mt-2 font-display font-bold text-plum">{g.name}</p>
                    <p className="line-clamp-2 text-xs text-plum-muted">{g.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {g.romantic ? <Badge tone="coral">Dating only</Badge> : null}
                      {g.isPremium ? (
                        <Badge tone="warning">
                          <Lock /> {g.priceLabel}
                        </Badge>
                      ) : g.weeklyAllowance ? (
                        <Badge tone="mint">{g.weeklyAllowance}/week free</Badge>
                      ) : null}
                    </div>
                    {g.availabilityNote ? <p className="mt-1 text-[11px] text-plum-muted">{g.availabilityNote}</p> : null}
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
                    <li key={g.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
                      <span className={cn("grid size-11 place-items-center rounded-xl", TONE_CLASSES[g.gift.tone])}>
                        <Icon name={g.gift.icon} className="size-5" />
                      </span>
                      {g.counterpart ? <Avatar seed={g.counterpart.avatarSeed} name={g.counterpart.displayName} photoUrl={g.counterpart.photos[0]?.url} size={32} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-plum">
                          {tab === "received" ? `${g.counterpart?.displayName ?? "Someone"} sent you ${g.gift.name}` : `You sent ${g.counterpart?.displayName ?? "someone"} ${g.gift.name}`}
                        </p>
                        {g.message ? <p className="truncate text-xs text-plum-muted">“{g.message}”</p> : null}
                      </div>
                      <span className="text-xs text-plum-muted">{timeAgo(g.createdAt)}</span>
                      {tab === "received" ? (
                        <label className="flex items-center gap-2 text-xs text-plum">
                          <Switch
                            checked={g.showOnProfile}
                            onCheckedChange={async (v) => {
                              const res = await receive({ transactionId: g.id, showOnProfile: v });
                              if (res.error) toast.error(errorMessage(res.error));
                            }}
                            aria-label="Show on my profile"
                          />
                          On profile
                        </label>
                      ) : null}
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
