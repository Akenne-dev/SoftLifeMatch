import { randomUUID } from "node:crypto";
import { formatKobo } from "@/server/domain/gifts";
import { audit } from "@/server/services/activityLog";
import { processPaystackEvent } from "@/server/services/billing";
import { initializePaystackTransaction, verifyPaystackTransaction } from "@/server/services/payments";
import { requireViewer } from "../context";
import { badInput, guard, notConfigured } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { SubscriptionPlanModel } from "../models";
import { enforce } from "../rateLimit";
import { loadSubscriptionStatus, PLAN_COLUMNS, priceLabel } from "./shared";

export const paymentResolvers: Resolvers = {
  SubscriptionPlan: {
    priceKobo: (p) => p.price_kobo,
    priceLabel: (p) => priceLabel(p.price_kobo, p.interval),
    purchasable: (p, _a, ctx) => ctx.env.paymentsConfigured && p.price_kobo > 0,
  },
  Query: {
    subscriptionPlans: (_p, _a, ctx) => ctx.db.asService((q) => q.query<SubscriptionPlanModel>(`select ${PLAN_COLUMNS} from public.subscription_plans where active order by position`)),
    subscriptionStatus: (_p, _a, ctx) => guard(() => loadSubscriptionStatus(ctx, requireViewer(ctx, { allowRestricted: true }).id)),
    paymentHistory: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<{ id: string; reference: string; amount_kobo: number; currency: string; status: string; created_at: Date; plan_name: string | null }>(
            `select p.id, p.reference, p.amount_kobo, p.currency, p.status, p.created_at,
                    (select name from public.subscription_plans sp where sp.id = p.plan_id) as plan_name
             from public.payments p where p.user_id = auth.uid() order by p.created_at desc limit 50`,
          ),
        );
        return rows.map((r) => ({
          id: r.id,
          reference: r.reference,
          amountKobo: r.amount_kobo,
          amountLabel: formatKobo(r.amount_kobo, r.currency),
          currency: r.currency,
          status: r.status,
          planName: r.plan_name,
          createdAt: r.created_at,
        }));
      }),
  },
  Mutation: {
    verifyPayment: (_p, { reference }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        enforce("checkout", viewer.id);
        const mine = await ctx.db.asService((q) => q.one<{ status: string }>(`select status from public.payments where reference = $1 and user_id = $2`, [reference, viewer.id]));
        if (!mine) throw badInput("We couldn't find that payment.");
        if (mine.status === "SUCCEEDED") return "SUCCEEDED";
        const tx = await verifyPaystackTransaction(reference);
        if (!tx) return "PENDING";
        if (tx.status !== "success") return tx.status === "abandoned" || tx.status === "failed" ? "FAILED" : "PENDING";
        // Same safe path as the webhook: amount and currency must match, and each payment is processed once.
        await processPaystackEvent(ctx.db, { event: "charge.success", data: { id: tx.id, reference: tx.reference, amount: tx.amount, currency: tx.currency, status: tx.status } });
        const after = await ctx.db.asService((q) => q.one<{ status: string }>(`select status from public.payments where reference = $1`, [reference]));
        return after?.status ?? "PENDING";
      }),
    createCheckout: (_p, { planCode }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("checkout", viewer.id);
        if (!ctx.env.paymentsConfigured) {
          throw notConfigured("paystack", "Payments aren't available yet. Premium plans will open once secure payments are switched on.");
        }
        const plan = await ctx.db.asService((q) => q.one<SubscriptionPlanModel>(`select ${PLAN_COLUMNS} from public.subscription_plans where code = $1 and active`, [planCode]));
        if (!plan || plan.price_kobo <= 0) throw badInput("That plan can't be purchased.");
        const reference = `slm_${randomUUID().replace(/-/g, "")}`;
        await ctx.db.asService(async (q) => {
          await q.query(`insert into public.payments (user_id, plan_id, reference, amount_kobo, currency) values ($1, $2, $3, $4, 'NGN')`, [viewer.id, plan.id, reference, plan.price_kobo]);
          await audit(q, { actorId: viewer.id, action: "billing.checkout_created", targetType: "payment", targetId: reference, metadata: { plan: plan.code } });
        });
        // Nothing is marked as paid here: only a verified webhook can do that.
        return initializePaystackTransaction({
          email: viewer.email,
          amountKobo: plan.price_kobo,
          reference,
          planCode: plan.provider_plan_code,
          metadata: { userId: viewer.id, planCode: plan.code },
        });
      }),
  },
};
