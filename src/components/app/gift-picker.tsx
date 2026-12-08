"use client";

import { Heart, Loader2, Send, Users } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, MotionConfig } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Dialog, DialogContent, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { GiftsQuery, SendGiftMutation } from "@/graphql/documents/engage";
import { giftStock, leftLabel } from "@/lib/gifts";
import { giftFitsConnection } from "@/server/domain/gifts";
import { cn, randomId } from "@/lib/utils";

/** Gift sending dialog: pick an owned gift, add a note, confirm, animate. */
function GiftPickerInner({
  open,
  onOpenChange,
  recipient,
  mode,
  celebrate = true,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  recipient: { id: string; name: string };
  mode: "DATING" | "FRIENDSHIP" | null;
  /** False where the screen behind plays its own animation, as the chat does. */
  celebrate?: boolean;
}) {
  const reduce = useReducedMotion();
  const [{ data, fetching }, refetch] = useQuery({ query: GiftsQuery, pause: !open });
  const [sendState, send] = useMutation(SendGiftMutation);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<{ name: string; icon: string; tone: string } | null>(null);
  const [idempotencyKey, setKey] = useState(() => randomId("gift_"));

  // Every gift stays in the list. The ones that don't suit this connection are greyed out and say why.
  const items = useMemo(() => {
    const all = giftStock(data?.giftCatalogue ?? [], data?.myGiftInventory.items ?? []).map((i) => ({ ...i, fits: giftFitsConnection(i.gift.audience, mode) }));
    return [...all.filter((i) => i.fits), ...all.filter((i) => !i.fits)];
  }, [data, mode]);
  const nothingLeft = items.every((i) => !i.quantity || !i.fits);
  const nextClaim = data ? new Date(data.myGiftInventory.nextClaimAt).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" }) : "";

  async function submit() {
    if (!selected) return;
    const res = await send({ input: { recipientId: recipient.id, giftId: selected, message: message || null, idempotencyKey } });
    if (res.error) {
      toast.error(errorMessage(res.error));
      return;
    }
    const g = res.data!.sendGift.gift;
    if (!celebrate) {
      setKey(randomId("gift_"));
      setMessage("");
      setSelected(null);
      refetch({ requestPolicy: "network-only" });
      onOpenChange(false);
      return;
    }
    setSent({ name: g.name, icon: g.icon, tone: g.tone });
    setKey(randomId("gift_"));
    setMessage("");
    setSelected(null);
    refetch({ requestPolicy: "network-only" });
    setTimeout(() => {
      setSent(null);
      onOpenChange(false);
    }, 4000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Send ${recipient.name} a gift`} description={mode === "FRIENDSHIP" ? "You're friends, so you can send friendly and everyday gifts. Romantic gifts are greyed out." : mode === "DATING" ? "You're dating, so you can send romantic and everyday gifts. Friendship gifts are greyed out." : "Pick something from your gifts and add a note."}>
        <AnimatePresence mode="wait">
          {sent ? (
            <motion.div key="sent" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-10 text-center" aria-live="polite">
              <motion.span
                className={cn("mx-auto grid size-24 place-items-center rounded-3xl", TONE_CLASSES[sent.tone])}
                animate={reduce ? undefined : { rotate: [0, -8, 8, 0], y: [0, -10, 0] }}
                transition={{ duration: 1, repeat: 3 }}
              >
                <span aria-hidden className="text-6xl leading-none">{sent.icon}</span>
              </motion.span>
              <p className="mt-4 font-display text-2xl font-extrabold text-ink">{sent.name} sent!</p>
            </motion.div>
          ) : fetching && !data ? (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : (
            <motion.div key="pick" className="space-y-4">
              {data && nothingLeft ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-notice p-3 text-sm font-medium text-notice-ink">
                  <span>{data.myGiftInventory.canClaimWeekly ? "Claim your free weekly gifts to start sending." : `You've used all your gifts. More arrive on ${nextClaim}.`}</span>
                  {data.myGiftInventory.canClaimWeekly ? (
                    <Button asChild size="sm" variant="accent">
                      <Link href="/app/gifts">Claim gifts</Link>
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <div className="grid max-h-[45dvh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4" role="radiogroup" aria-label="Choose a gift">
                {items.map(({ gift, quantity, fits }) => (
                  <button
                    key={gift.id}
                    role="radio"
                    aria-checked={selected === gift.id}
                    disabled={!quantity || !fits}
                    onClick={() => setSelected(gift.id)}
                    className={cn("rounded-2xl border-2 p-3 text-center transition disabled:cursor-not-allowed disabled:opacity-50", selected === gift.id ? "border-accent-strong bg-accent-soft" : "border-ink/8 enabled:hover:border-ink/20")}
                  >
                    <span className={cn("mx-auto grid size-11 place-items-center rounded-xl", TONE_CLASSES[gift.tone])}>
                      <span aria-hidden className="text-3xl leading-none">{gift.icon}</span>
                    </span>
                    <span className="mt-1.5 block truncate text-xs font-bold text-ink">{gift.name}</span>
                    {gift.audience !== "EVERYONE" ? (
                      <span className={cn("mt-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold", gift.audience === "ROMANTIC" ? "bg-coral/25 text-ink" : "bg-mint/40 text-ink")}>
                        {gift.audience === "ROMANTIC" ? <Heart className="size-2.5" /> : <Users className="size-2.5" />}
                        {gift.audience === "ROMANTIC" ? "Romantic" : "Friends"}
                      </span>
                    ) : null}
                    <span className="block text-[11px] font-semibold text-ink-muted">{fits ? leftLabel(quantity) : gift.audience === "ROMANTIC" ? "Dating only" : "Friends only"}</span>
                  </button>
                ))}
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1"><Heart className="size-3" /> Romantic: for dating</span>
                <span className="inline-flex items-center gap-1"><Users className="size-3" /> Friends: for friendships</span>
                <span>No tag: anyone</span>
              </p>
              <Field label="Add a note (optional)">{(p) => <Input {...p} maxLength={200} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Thinking of you…" />}</Field>
              <Button variant="accent" className="w-full" size="lg" disabled={!selected || sendState.fetching} onClick={submit}>
                {sendState.fetching ? <Loader2 className="animate-spin" /> : <Send />} Send gift
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

/** Honours the device's "reduce motion" setting. */
export function GiftPicker(props: Parameters<typeof GiftPickerInner>[0]) {
  return (
    <MotionConfig reducedMotion="user">
      <GiftPickerInner {...props} />
    </MotionConfig>
  );
}
