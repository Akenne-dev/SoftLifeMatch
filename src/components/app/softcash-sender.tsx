"use client";

import { Banknote, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { GiftBurst, type Burst } from "@/components/app/gift-burst";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, Field, Input } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { MySoftCashQuery, RequestSoftCashMutation, SendSoftCashMutation } from "@/graphql/documents/softcash";
import { AMOUNT_CHIPS, ASK_NOTE_CHIPS, compactNaira, naira, NOTE_CHIPS, STYLE_INFO, type SoftCashStyleKey } from "@/lib/softcash";
import { cn } from "@/lib/utils";

/** Send pretend money to anybody. Not real money, can't be bought or cashed out. */
export function SoftCashSender({
  open,
  onOpenChange,
  recipient,
  mode,
  defaultStyle,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipient: { id: string; name: string };
  mode?: "DATING" | "FRIENDSHIP" | null;
  /** Start on a particular style, for example "SPRAY" when spraying an activity's host. */
  defaultStyle?: SoftCashStyleKey;
  title?: string;
}) {
  const [{ data }, refetch] = useQuery({ query: MySoftCashQuery, pause: !open, requestPolicy: "cache-and-network" });
  const [state, send] = useMutation(SendSoftCashMutation);
  const [askState, ask] = useMutation(RequestSoftCashMutation);
  const [kind, setKind] = useState<"SEND" | "ASK">("SEND");
  const [amount, setAmount] = useState("1000000");
  const [style, setStyle] = useState<SoftCashStyleKey>(defaultStyle ?? (mode === "DATING" ? "SHOWER" : mode === "FRIENDSHIP" ? "SPRAY" : "DASH"));
  const [note, setNote] = useState("");
  const [burst, setBurst] = useState<Burst | null>(null);
  const endBurst = useCallback(() => setBurst(null), []);
  const wallet = data?.mySoftCash;
  const value = Number(amount.replace(/[^\d]/g, "")) || 0;

  useEffect(() => {
    if (open) refetch({ requestPolicy: "network-only" });
  }, [open, refetch]);

  async function submit() {
    if (kind === "ASK") {
      const res = await ask({ targetId: recipient.id, amount: value, note: note.trim() || null });
      if (res.error) return toast.error(errorMessage(res.error));
      toast.success(`Abeg sent! ${recipient.name} will see your request ${"🙏"}`);
      setNote("");
      onOpenChange(false);
      return;
    }
    const res = await send({ recipientId: recipient.id, amount: value, style, note: note.trim() || null });
    if (res.error) return toast.error(errorMessage(res.error));
    setBurst({ id: `${Date.now()}`, emoji: STYLE_INFO[style].emoji, title: `You ${STYLE_INFO[style].verb} ${recipient.name} ${naira(value)}!` });
    setNote("");
    onOpenChange(false);
    refetch({ requestPolicy: "network-only" });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={title ?? (kind === "ASK" ? `Abeg ${recipient.name} for some SoftCash` : `Dash ${recipient.name} some SoftCash`)} description="This is pretend money for fun. It's not real money and can't be cashed out.">
          <div className="space-y-4">
            <div role="tablist" aria-label="Send or ask" className="grid grid-cols-2 gap-1 rounded-full bg-ink/8 p-1">
              {(["SEND", "ASK"] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={cn("rounded-full py-1.5 text-sm font-bold", kind === k ? "bg-surface text-ink shadow-soft" : "text-ink-muted")}>
                  {k === "SEND" ? "Dash 💸" : "Abeg 🙏"}
                </button>
              ))}
            </div>
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-ink">
              Your wallet: {wallet ? naira(wallet.balance) : "…"} <span className="font-normal text-ink-muted">(pretend naira)</span>
            </p>
            {kind === "SEND" ? (
            <div role="radiogroup" aria-label="Style" className="grid grid-cols-3 gap-2">
              {(Object.keys(STYLE_INFO) as SoftCashStyleKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={style === k}
                  onClick={() => setStyle(k)}
                  className={cn("rounded-2xl border-2 p-2.5 text-center transition", style === k ? "border-accent-strong bg-accent-soft" : "border-ink/10 hover:border-ink/25")}
                >
                  <span aria-hidden className="block text-2xl">{STYLE_INFO[k].emoji}</span>
                  <span className="block text-xs font-bold text-ink">{STYLE_INFO[k].label}</span>
                </button>
              ))}
            </div>
            ) : (
              <p className="rounded-xl bg-ink/6 px-3 py-2 text-sm text-ink-muted">Ask nicely! {recipient.name} can dash it to you or ignore it. They get a notification.</p>
            )}
            <Field label="How much?" hint={`From ${naira(wallet?.minimumSend ?? 1000)}. You can send one person up to ${naira(wallet?.dailyCapPerPerson ?? 50_000_000)} a day.`}>
              {(f) => <Input {...f} inputMode="numeric" value={value ? value.toLocaleString("en-NG") : ""} onChange={(e) => setAmount(e.target.value)} placeholder="1,000,000" />}
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {AMOUNT_CHIPS.map((a) => (
                <button key={a} type="button" onClick={() => setAmount(String(a))} className={cn("rounded-full border px-3 py-1 text-sm font-semibold", value === a ? "border-accent-strong bg-accent-soft text-ink" : "border-ink/15 text-ink-muted hover:text-ink")}>
                  {compactNaira(a)}
                </button>
              ))}
              {wallet && kind === "SEND" ? (
                <button type="button" onClick={() => setAmount(String(Math.min(wallet.balance, wallet.dailyCapPerPerson)))} className="rounded-full border border-ink/15 px-3 py-1 text-sm font-semibold text-ink-muted hover:text-ink">
                  All in 🔥
                </button>
              ) : null}
            </div>
            <Field label="Add a note (optional)">{(f) => <Input {...f} maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For the jollof 🍚" />}</Field>
            <div className="flex flex-wrap gap-1.5">
              {(kind === "ASK" ? ASK_NOTE_CHIPS : NOTE_CHIPS).map((n) => (
                <button key={n} type="button" onClick={() => setNote(n)} className="rounded-full bg-ink/6 px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink">
                  {n}
                </button>
              ))}
            </div>
            <Button variant="accent" className="w-full" disabled={state.fetching || askState.fetching || value < (wallet?.minimumSend ?? 1000)} onClick={submit}>
              {state.fetching || askState.fetching ? <Loader2 className="animate-spin" /> : <Banknote />} {kind === "ASK" ? "Abeg send" : STYLE_INFO[style].label} {value ? naira(value) : ""}
            </Button>
            <p className="text-center text-xs text-ink-muted">SoftCash is pretend money. It has no real value, can&apos;t be bought and can&apos;t be cashed out.</p>
          </div>
        </DialogContent>
      </Dialog>
      <GiftBurst burst={burst} onDone={endBurst} />
    </>
  );
}
