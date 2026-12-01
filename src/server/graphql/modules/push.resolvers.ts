import { isPushEndpoint, pushLater, vapidKeys } from "@/server/services/push";
import { requireViewer } from "../context";
import { badInput, guard } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";

const MAX_DEVICES = 10;

export const pushResolvers: Resolvers = {
  Query: {
    pushPublicKey: (_p, _a, ctx) => vapidKeys(ctx.env.sessionSecret).publicKey,
  },

  Mutation: {
    savePushSubscription: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { endpoint, p256dh, auth } = input;
        if (endpoint.length > 1000 || !isPushEndpoint(endpoint) || !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,40}$/.test(auth)) {
          throw badInput("This browser's notification details weren't accepted.");
        }
        await ctx.db.asService(async (q) => {
          // A device belongs to whoever is signed in on it now.
          await q.query(
            `insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)
             on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now()`,
            [viewer.id, endpoint, p256dh, auth],
          );
          await q.query(
            `delete from public.push_subscriptions where user_id = $1 and id not in (select id from public.push_subscriptions where user_id = $1 order by created_at desc limit ${MAX_DEVICES})`,
            [viewer.id],
          );
        });
        return true;
      }),

    removePushSubscription: (_p, { endpoint }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        await ctx.db.asService((q) => q.query(`delete from public.push_subscriptions where user_id = $1 and endpoint = $2`, [viewer.id, endpoint]));
        return true;
      }),

    sendTestPush: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("testPush", viewer.id);
        pushLater(ctx.db, [{ userId: viewer.id, title: "SoftLifeMatch", body: "Notifications are working on this device.", link: "/app/notifications", tag: "test" }]);
        return true;
      }),
  },
};
