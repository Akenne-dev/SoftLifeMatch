"use client";

import { Check, Loader2, Store } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, ErrorNotice } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { BuyShopItemMutation, EquipShopItemMutation, ShopQuery } from "@/graphql/documents/extras";
import { frameClass, naira } from "@/lib/softcash";
import { cn } from "@/lib/utils";

/** Spend SoftCash on profile frames. Bought frames are yours for good. */
export function SoftCashShop({ onSpent }: { onSpent?: () => void }) {
  const [{ data, error }, refetch] = useQuery({ query: ShopQuery, requestPolicy: "cache-and-network" });
  const [buying, buy] = useMutation(BuyShopItemMutation);
  const [, equip] = useMutation(EquipShopItemMutation);
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (!data) return null;
  const balance = data.mySoftCash.balance;

  async function act(fn: () => Promise<{ error?: Parameters<typeof errorMessage>[0] }>, ok: string) {
    const res = await fn();
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success(ok);
    refetch({ requestPolicy: "network-only" });
    onSpent?.();
  }

  return (
    <Card>
      <CardHeader title="SoftCash shop" description="Make your photo stand out in Discover and on your profile. You keep what you buy." />
      <CardBody>
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.shopItems.map((i) => (
            <li key={i.key} className="flex items-center gap-4 rounded-2xl border border-ink/10 p-4">
              <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl", frameClass(i.key))}>
                🙂
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{i.name}</p>
                <p className="text-xs text-ink-muted">{i.description}</p>
                <p className="mt-1 text-sm font-bold text-ink">{i.owned ? "Yours ✔" : naira(i.price)}</p>
              </div>
              {i.owned ? (
                <Button size="sm" variant={i.equipped ? "outline" : "accent"} onClick={() => act(() => equip({ key: i.equipped ? null : i.key }), i.equipped ? "Frame removed" : `${i.name} is on!`)}>
                  {i.equipped ? <Check /> : null} {i.equipped ? "Wearing" : "Wear it"}
                </Button>
              ) : (
                <Button size="sm" variant="soft" disabled={buying.fetching || balance < i.price} onClick={() => act(() => buy({ key: i.key }), `You bought the ${i.name}!`)}>
                  {buying.fetching ? <Loader2 className="animate-spin" /> : <Store />} Buy
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
