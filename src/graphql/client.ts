"use client";

import { createClient as createSseClient } from "graphql-sse";
import { cacheExchange, Client, CombinedError, fetchExchange, subscriptionExchange, type Exchange } from "urql";
import { filter, pipe } from "wonka";

/**
 * urql client.
 *  - Queries & mutations: POST /api/graphql with the same-origin session cookie.
 *  - Subscriptions: GraphQL over Server-Sent Events (graphql-sse, distinct
 *    connections mode), which GraphQL Yoga supports natively.
 *  - Cache: urql's document cache, invalidated by __typename whenever a
 *    mutation returns an entity of that type; lists use cache-and-network.
 */
/**
 * While a page is rendered on the server there is no session cookie and no
 * relative URL to fetch, so operations stop here and pages render their loading
 * state. Letting them continue also makes urql read the clock, which Cache
 * Components reports as a "Blocking Route" error.
 */
const browserOnlyExchange: Exchange =
  ({ forward }) =>
  (operations$) =>
    forward(pipe(operations$, filter(() => typeof window !== "undefined")));

export function createUrqlClient(): Client {
  const sse = typeof window !== "undefined" ? createSseClient({ url: "/api/graphql", credentials: "same-origin", retryAttempts: 5 }) : null;

  return new Client({
    url: "/api/graphql",
    preferGetMethod: false,
    requestPolicy: "cache-and-network",
    fetchOptions: { credentials: "same-origin" },
    exchanges: [
      browserOnlyExchange,
      cacheExchange,
      fetchExchange,
      subscriptionExchange({
        forwardSubscription(request) {
          return {
            subscribe(sink) {
              if (!sse) return { unsubscribe: () => undefined };
              const dispose = sse.subscribe({ query: request.query ?? "", variables: request.variables }, sink);
              return { unsubscribe: dispose };
            },
          };
        },
      }),
    ],
  });
}

/** Human-readable message for a urql error (server messages are already user-safe). */
export function errorMessage(error: CombinedError | undefined | null, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  const gql = error.graphQLErrors[0];
  if (gql?.message) return gql.message;
  if (error.networkError) return "We couldn't reach SoftLifeMatch. Check your connection and try again.";
  return fallback;
}

export function errorCode(error: CombinedError | undefined | null): string | undefined {
  return error?.graphQLErrors[0]?.extensions?.code as string | undefined;
}

export function fieldErrors(error: CombinedError | undefined | null): Record<string, string> {
  return (error?.graphQLErrors[0]?.extensions?.fieldErrors as Record<string, string> | undefined) ?? {};
}
