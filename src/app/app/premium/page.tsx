"use client";

import { BadgeCheck, Crown, Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Badge, Card, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CreateCheckoutMutation, PremiumQuery } from "@/graphql/documents/engage";
import type { PlanCode } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

export default function PremiumPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: PremiumQuery });
  const [checkoutState, checkout] = useMutation(CreateCheckoutMutation);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const current = data.subscriptionStatus.plan.code;

  async function buy(code: PlanCode) {
    const res = await checkout({ planCode: code });
    if (res.error) return toast.error(errorMessage(res.error));
    // Hand off to Paystack's hosted checkout. The plan activates only after Paystack's verified webhook.
    window.location.assign(res.data!.createCheckout.authorizationUrl);
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Plans" title="Free where it matters" description="Matching, messaging, seeing who likes you and activities are always free. Paid plans add extras, never access to people." />
      {!data.appConfig.paymentsConfigured ? (
        <p className="flex items-start gap-2 rounded-2xl border border-ink/10 theme-ivory p-4 text-sm text-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0" /> Secure payments aren&apos;t live yet, so paid plans can&apos;t be purchased. Prices are shown for transparency.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {data.subscriptionPlans.map((p) => {
          const isCurrent = p.code === current;
          return (
            <Card key={p.id} className={cn("flex flex-col p-6", isCurrent && "ring-2 ring-accent-strong")}>
              <div className="flex items-center justify-between">
                <p className="font-display text-xl font-bold text-ink">{p.name}</p>
                {isCurrent ? <Badge tone="accent">Current plan</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-ink-muted">{p.description}</p>
              <p className="mt-4 font-display text-3xl font-extrabold text-ink">{p.priceLabel}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-ink">
                    <BadgeCheck className="mt-0.5 size-4 shrink-0 text-sage-deep" /> {f}
                  </li>
                ))}
              </ul>
              {p.code === "FREE" ? null : isCurrent ? (
                <Button className="mt-6" variant="outline" disabled>
                  Active
                </Button>
              ) : p.purchasable ? (
                <Button className="mt-6" variant="accent" disabled={checkoutState.fetching} onClick={() => buy(p.code)}>
                  {checkoutState.fetching ? <Loader2 className="animate-spin" /> : <Crown />} Upgrade with Paystack
                </Button>
              ) : (
                <Button className="mt-6" variant="outline" disabled>
                  Coming soon
                </Button>
              )}
            </Card>
          );
        })}
      </div>
      <section>
        <SectionTitle>Payment history</SectionTitle>
        {data.paymentHistory.length ? (
          <ul className="divide-y divide-ink/8 rounded-[var(--radius-card)] border border-ink/8 theme-ivory">
            {data.paymentHistory.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="text-ink">
                  {p.planName ?? "Payment"} · {new Date(p.createdAt).toLocaleDateString()}
                </span>
                <span className="font-semibold text-ink">{p.amountLabel}</span>
                <Badge tone={p.status === "SUCCEEDED" ? "mint" : p.status === "PENDING" ? "warning" : "danger"}>{p.status}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">No payments yet.</p>
        )}
      </section>
    </div>
  );
}
