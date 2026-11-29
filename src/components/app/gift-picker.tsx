"use client";

import { Gift, Loader2, Send } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { TONE_CLASSES } from "@/components/ui/icon";
import { Dialog, DialogContent, EmptyState, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { GiftsQuery, SendGiftMutation } from "@/graphql/documents/engage";
import { cn, randomId } from "@/lib/utils";

/** Gift sending dialog: pick an owned gift, add a note, confirm, animate. */
export function GiftPicker({
  open,
  onOpenChange,
  recipient,
  mode,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  recipient: { id: string; name: string };
  mode: "DATING" | "FRIENDSHIP" | null;
}) {
  const reduce = useReducedMotion();
  const [{ data, fetching }, refetch] = useQuery({ query: GiftsQuery, pause: !open });
  const [sendState, send] = useMutation(SendGiftMutation);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<{ name: string; icon: string; tone: string } | null>(null);
  const [idempotencyKey, setKey] = useState(() => randomId("gift_"));

  const items = useMemo(() => (data?.myGiftInventory.items ?? []).filter((i) => mode === "DATING" || !i.gift.romantic), [data, mode]);

  async function submit() {
    if (!selected) return;
    const res = await send({ input: { recipientId: recipient.id, giftId: selected, message: message || null, idempotencyKey } });
    if (res.error) {
      toast.error(errorMessage(res.error));
      return;
    }
    const g = res.data!.sendGift.gift;
    setSent({ name: g.name, icon: g.icon, tone: g.tone });
    setKey(randomId("gift_"));
    setMessage("");
    setSelected(null);
    refetch({ requestPolicy: "network-only" });
    setTimeout(() => {
      setSent(null);
      onOpenChange(false);
    }, 1800);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Send ${recipient.name} a gift`} description={mode === "FRIENDSHIP" ? "Friendship connections can receive friendly gifts. Romantic gifts are for dating matches only." : "Pick something from your gifts and add a note."}>
        <AnimatePresence mode="wait">
          {sent ? (
            <motion.div key="sent" initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-10 text-center" aria-live="polite">
              <motion.span
                className={cn("mx-auto grid size-24 place-items-center rounded-3xl", TONE_CLASSES[sent.tone])}
                animate={reduce ? undefined : { rotate: [0, -8, 8, 0], y: [0, -10, 0] }}
                transition={{ duration: 1, repeat: 1 }}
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
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Gift />}
              title="No gifts to send right now"
              body={data?.myGiftInventory.canClaimWeekly ? "Claim your free weekly gifts first." : "Your free gifts refresh every week."}
              action={
                <Button asChild variant="accent">
                  <Link href="/app/gifts">Go to gifts</Link>
                </Button>
              }
            />
          ) : (
            <motion.div key="pick" className="space-y-4">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Choose a gift">
                {items.map(({ gift, quantity }) => (
                  <button
                    key={gift.id}
                    role="radio"
                    aria-checked={selected === gift.id}
                    onClick={() => setSelected(gift.id)}
                    className={cn("rounded-2xl border-2 p-3 text-center transition", selected === gift.id ? "border-accent-strong bg-accent-soft" : "border-ink/8 hover:border-ink/20")}
                  >
                    <span className={cn("mx-auto grid size-11 place-items-center rounded-xl", TONE_CLASSES[gift.tone])}>
                      <span aria-hidden className="text-3xl leading-none">{gift.icon}</span>
                    </span>
                    <span className="mt-1.5 block truncate text-xs font-bold text-ink">{gift.name}</span>
                    <span className="text-[11px] text-ink-muted">×{quantity}</span>
                  </button>
                ))}
              </div>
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
