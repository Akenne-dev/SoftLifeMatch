import "server-only";
import type { Database } from "@/server/db";
import { audit, notify } from "./activityLog";

/**
 * Processes a VERIFIED Paystack webhook event (signature already checked by the
 * route). Idempotent: each event is recorded once in payment_events, so a
 * duplicate delivery changes nothing. A payment only succeeds when the amount
 * and currency match what we asked Paystack to charge.
 */
export interface PaystackEvent {
  event: string;
  data: { id?: number | string; reference?: string; amount?: number; currency?: string; status?: string };
}

export type ProcessResult = "PROCESSED" | "DUPLICATE" | "IGNORED" | "MISMATCH" | "UNKNOWN_REFERENCE";

export async function processPaystackEvent(db: Database, evt: PaystackEvent): Promise<ProcessResult> {
  const reference = evt.data.reference;
  const eventKey = `${evt.event}:${evt.data.id ?? reference ?? "unknown"}`;
  return db.asService(async (q) => {
    const inserted = await q.one<{ id: string }>(
      `insert into public.payment_events (provider, event_key, event_type, payload) values ('PAYSTACK', $1, $2, $3::jsonb)
       on conflict (provider, event_key) do nothing returning id`,
      [eventKey, evt.event, JSON.stringify(evt)],
    );
    if (!inserted) return "DUPLICATE";
    if (evt.event !== "charge.success" || !reference) return "IGNORED";

    const payment = await q.one<{ id: string; user_id: string; plan_id: string | null; item_key: string | null; amount_kobo: number; currency: string; status: string }>(
      `select id, user_id, plan_id, item_key, amount_kobo, currency, status from public.payments where reference = $1 for update`,
      [reference],
    );
    if (!payment) return "UNKNOWN_REFERENCE";
    if (payment.status === "SUCCEEDED") return "DUPLICATE";
    if (evt.data.amount !== payment.amount_kobo || (evt.data.currency ?? "NGN") !== payment.currency || evt.data.status !== "success") {
      await q.query(`update public.payments set status = 'FAILED' where id = $1`, [payment.id]);
      await audit(q, { actorId: payment.user_id, action: "billing.payment_mismatch", targetType: "payment", targetId: payment.id, metadata: { received: evt.data.amount } });
      return "MISMATCH";
    }

    await q.query(`update public.payments set status = 'SUCCEEDED', verified_at = now() where id = $1`, [payment.id]);
    if (payment.plan_id) {
      await q.query(`update public.subscriptions set status = 'CANCELLED' where user_id = $1 and status = 'ACTIVE'`, [payment.user_id]);
      await q.query(
        `insert into public.subscriptions (user_id, plan_id, status, provider, current_period_end) values ($1, $2, 'ACTIVE', 'PAYSTACK', now() + interval '30 days')`,
        [payment.user_id, payment.plan_id],
      );
    }
    // The perks: premium gifts to send. Plus gets 2 of each everyday premium gift, Premium gets 3 of every premium gift.
    if (payment.plan_id) {
      const plan = await q.one<{ code: string }>(`select code from public.subscription_plans where id = $1`, [payment.plan_id]);
      const each = plan?.code === "PREMIUM" ? 3 : plan?.code === "PLUS" ? 2 : 0;
      if (each > 0) {
        await q.query(
          `insert into public.gift_inventory (user_id, gift_id, quantity)
           select $1, id, $2 from public.gifts where is_premium and active and ($3 or not romantic)
           on conflict (user_id, gift_id) do update set quantity = public.gift_inventory.quantity + excluded.quantity, updated_at = now()`,
          [payment.user_id, each, plan?.code === "PREMIUM"],
        );
      }
    }
    // A profile frame: it's theirs for good.
    if (payment.item_key) {
      await q.query(`insert into public.softcash_purchases (user_id, item_key) values ($1, $2) on conflict do nothing`, [payment.user_id, payment.item_key]);
    }
    await audit(q, { actorId: payment.user_id, action: "billing.payment_succeeded", targetType: "payment", targetId: payment.id });
    await notify(
      q,
      payment.item_key
        ? { userId: payment.user_id, kind: "PAYMENT", title: "Payment confirmed", body: "Your new frame is unlocked. Tap Wear it to show it off.", link: "/app/softcash" }
        : { userId: payment.user_id, kind: "PAYMENT", title: "Payment confirmed", body: "Thank you! Your plan is now active.", link: "/app/premium" },
    );
    return "PROCESSED";
  });
}
