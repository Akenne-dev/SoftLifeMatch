"use client";

import { CalendarDays, CircleCheck, Crown, Info, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CreateCheckoutMutation, PremiumQuery, VerifyPaymentMutation } from "@/graphql/documents/engage";
import type { PlanCode } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

export default function PremiumPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: PremiumQuery });
  const [checkoutState, checkout] = useMutation(CreateCheckoutMutation);
  const [verifyState, verifyPayment] = useMutation(VerifyPaymentMutation);
  const checked = useRef(false);

  // Paystack sends the member back here with ?reference=... Ask Paystack what happened and activate the plan.
  useEffect(() => {
    if (checked.current) return;
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference) return;
    checked.current = true;
    void verifyPayment({ reference }).then((res) => {
      window.history.replaceState(null, "", "/app/premium");
      if (res.error) toast.error(errorMessage(res.error));
      else if (res.data?.verifyPayment === "SUCCEEDED") toast.success("Payment confirmed. Your plan is active.", { duration: 6000 });
      else if (res.data?.verifyPayment === "FAILED") toast.error("That payment didn't go through. You haven't been charged.");
      else toast.message("Your payment is still being confirmed. This page will update shortly.");
      refetch({ requestPolicy: "network-only" });
    });
  }, [verifyPayment, refetch]);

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
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Plans</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-accent-ink sm:text-5xl">Free where it matters</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink sm:text-lg">Matching, messaging, seeing who likes you and activities are always free. Paid plans add extras, never access to people.</p>
      </header>
      {verifyState.fetching ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl border border-ink/10 theme-ivory p-4 text-sm text-ink">
          <Loader2 className="size-4 animate-spin" /> Confirming your payment with Paystack…
        </p>
      ) : null}
      {data.subscriptionStatus.isPaid && data.subscriptionStatus.currentPeriodEnd ? (
        <p className="rounded-2xl border border-success/30 bg-success/10 p-4 text-sm text-ink">
          You&apos;re on <strong>{data.subscriptionStatus.plan.name}</strong> until {new Date(data.subscriptionStatus.currentPeriodEnd).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}. Renew any time to keep your perks.
        </p>
      ) : null}
      {!data.appConfig.paymentsConfigured ? (
        <p className="flex items-start gap-3 rounded-2xl border border-ink/8 bg-notice/60 px-4 py-3 text-sm text-ink shadow-soft sm:items-center sm:px-5">
          <Info className="mt-0.5 size-5 shrink-0 sm:mt-0" /> Secure payments aren&apos;t live yet, so paid plans can&apos;t be purchased. Prices are shown for transparency.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        {data.subscriptionPlans.map((p) => {
          const isCurrent = p.code === current;
          return (
            <section key={p.id} aria-label={p.name} className={cn("flex flex-col rounded-[var(--radius-card)] border theme-ivory p-5 shadow-soft sm:p-6", isCurrent ? "border-2 border-accent-strong" : "border-ink/8")}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-accent-ink sm:text-2xl">{p.name}</h2>
                {isCurrent ? <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink sm:text-sm">Current plan</span> : null}
              </div>
              <p className="mt-1 text-xs text-ink-muted sm:mt-2 sm:text-base">{p.description}</p>
              <p className="mt-3 whitespace-nowrap font-display text-2xl font-extrabold text-accent-ink sm:mt-5 sm:text-3xl xl:text-[2.1rem]">{p.priceLabel}</p>
              <ul className="mt-3 flex-1 space-y-1.5 sm:mt-5 sm:space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-xs text-ink sm:text-base">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-success sm:size-5" /> {f}
                  </li>
                ))}
              </ul>
              {p.code === "FREE" ? null : isCurrent && !p.purchasable ? (
                <Button className="mt-5 h-11 w-full rounded-full" variant="outline" disabled>
                  Active
                </Button>
              ) : p.purchasable ? (
                <Button className="mt-5 h-11 w-full rounded-full" variant="accent" disabled={checkoutState.fetching} onClick={() => buy(p.code)}>
                  {checkoutState.fetching ? <Loader2 className="animate-spin" /> : <Crown />} {isCurrent ? "Renew" : "Upgrade"} with Paystack
                </Button>
              ) : (
                <button type="button" disabled className="mt-5 h-11 w-full cursor-not-allowed rounded-full bg-ink/8 text-sm font-semibold text-ink-muted sm:h-12 sm:text-base">
                  Coming soon
                </button>
              )}
            </section>
          );
        })}
      </div>
      <section aria-labelledby="payment-history" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft sm:p-6">
        <h2 id="payment-history" className="mb-3 flex items-center gap-2.5 font-display text-xl font-bold text-accent-ink sm:text-2xl">
          <CalendarDays aria-hidden className="size-5 sm:size-6" /> Payment history
        </h2>
        {data.paymentHistory.length ? (
          <ul className="divide-y divide-ink/8">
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
          <p className="text-sm text-ink sm:text-base">No payments yet.</p>
        )}
      </section>
    </div>
  );
}
