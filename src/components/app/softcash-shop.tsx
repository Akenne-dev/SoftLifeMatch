"use client";

import { Check, CreditCard, Loader2, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, ErrorNotice } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { BuyShopItemMutation, EquipShopItemMutation, ShopQuery } from "@/graphql/documents/extras";
import { VerifyPaymentMutation } from "@/graphql/documents/engage";
import { frameClass } from "@/lib/softcash";
import { cn } from "@/lib/utils";

/** Profile frames, bought once with real money through Paystack and kept for good. */
export function SoftCashShop({ onSpent }: { onSpent?: () => void }) {
  const [{ data, error }, refetch] = useQuery({ query: ShopQuery, requestPolicy: "cache-and-network" });
  const [, buy] = useMutation(BuyShopItemMutation);
  const [, equip] = useMutation(EquipShopItemMutation);
  const [, verifyPayment] = useMutation(VerifyPaymentMutation);
  const [paying, setPaying] = useState<string | null>(null);
  const checked = useRef(false);

  // Paystack sends the member back here with ?reference=... Confirm the payment and unlock the frame.
  useEffect(() => {
    if (checked.current) return;
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference) return;
    checked.current = true;
    void verifyPayment({ reference }).then((res) => {
      window.history.replaceState(null, "", window.location.pathname);
      if (res.error) toast.error(errorMessage(res.error));
      else if (res.data?.verifyPayment === "SUCCEEDED") toast.success("Payment confirmed. Your new frame is unlocked!", { duration: 6000 });
      else if (res.data?.verifyPayment === "FAILED") toast.error("That payment didn't go through. You haven't been charged.");
      else toast.message("Your payment is still being confirmed. Your frame will appear shortly.");
      refetch({ requestPolicy: "network-only" });
    });
  }, [verifyPayment, refetch]);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (!data) return null;
  const live = data.shopItems.some((i) => i.purchasable);

  async function pay(key: string) {
    setPaying(key);
    const res = await buy({ key });
    if (res.error) {
      setPaying(null);
      return toast.error(errorMessage(res.error));
    }
    // Paystack is a different site, so this is a full page load.
    window.location.assign(res.data!.buyShopItem.authorizationUrl);
  }

  async function wear(key: string | null, ok: string) {
    const res = await equip({ key });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success(ok);
    refetch({ requestPolicy: "network-only" });
    onSpent?.();
  }

  return (
    <Card>
      <CardHeader title="Profile frames" description="Make your photo stand out in Discover and on your profile. Paid once with your card or bank through Paystack, and yours to keep." />
      <CardBody>
        {!live ? <p className="mb-3 rounded-2xl bg-ink/6 p-3 text-sm text-ink-muted">Card payments aren&apos;t switched on yet, so frames can&apos;t be bought right now. Frames you already own still work.</p> : null}
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.shopItems.map((i) => (
            <li key={i.key} className="flex items-center gap-4 rounded-2xl border border-ink/10 p-4">
              <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl", frameClass(i.key))}>
                🙂
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{i.name}</p>
                <p className="text-xs text-ink-muted">{i.description}</p>
                <p className="mt-1 text-sm font-bold text-ink">{i.owned ? "Yours ✔" : i.priceLabel}</p>
              </div>
              {i.owned ? (
                <Button size="sm" variant={i.equipped ? "outline" : "accent"} onClick={() => wear(i.equipped ? null : i.key, i.equipped ? "Frame removed" : `${i.name} is on!`)}>
                  {i.equipped ? <Check /> : null} {i.equipped ? "Wearing" : "Wear it"}
                </Button>
              ) : (
                <Button size="sm" variant="soft" disabled={!i.purchasable || paying !== null} onClick={() => pay(i.key)}>
                  {paying === i.key ? <Loader2 className="animate-spin" /> : i.purchasable ? <CreditCard /> : <Lock />} Pay {i.priceLabel}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
