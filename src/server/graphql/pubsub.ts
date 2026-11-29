import { createPubSub } from "graphql-yoga";

/**
 * Realtime fan-out for GraphQL subscriptions (delivered over Server-Sent
 * Events). Topics are keyed by the RECIPIENT, so a subscriber only ever
 * receives events addressed to them; resolvers still re-check access per event.
 *
 * In-memory for a single instance. For horizontal scaling pass a Redis event
 * target (@graphql-yoga/redis-event-target) or bridge Supabase Realtime here —
 * see docs/ARCHITECTURE.md.
 */
export type PubSubTopics = {
  MESSAGE: [userId: string, payload: { messageId: string; conversationId: string }];
  TYPING: [conversationId: string, payload: { conversationId: string; userId: string; typing: boolean; at: string }];
  NOTIFICATION: [userId: string, payload: { notificationId: string }];
};

export type AppPubSub = ReturnType<typeof createPubSub<PubSubTopics>>;

declare global {
  var __softlifePubSub: AppPubSub | undefined;
}

export function getPubSub(): AppPubSub {
  if (!globalThis.__softlifePubSub) globalThis.__softlifePubSub = createPubSub<PubSubTopics>();
  return globalThis.__softlifePubSub;
}
