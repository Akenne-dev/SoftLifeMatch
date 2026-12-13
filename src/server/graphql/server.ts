import { GraphQLError } from "graphql";
import { createYoga, type Plugin } from "graphql-yoga";
import type { CookieJar } from "@/server/auth/cookies";
import { reportError } from "@/server/services/observability";
import { buildContext, type ContextDeps, type GraphQLContext } from "./context";
import { hit, LIMITS } from "./rateLimit";
import { buildSchema } from "./schema";
import { complexityLimitRule, depthLimitRule, maxAliasesRule, noIntrospectionRule } from "./security";

/**
 * The GraphQL server (GraphQL Yoga), framework-independent: the Next.js route
 * handler and the integration tests both call `yoga.fetch(request)`.
 */
const APP_ERROR_CODES = new Set([
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "BAD_USER_INPUT",
  "CONFLICT",
  "RATE_LIMITED",
  "INSUFFICIENT_BALANCE",
  "NOT_CONFIGURED",
  "TWO_FACTOR_REQUIRED",
  "ACCOUNT_RESTRICTED",
  "QUERY_TOO_COMPLEX",
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
  "BAD_REQUEST",
]);

function findAppError(error: unknown): GraphQLError | null {
  let current: unknown = error;
  for (let i = 0; i < 5 && current; i++) {
    if (current instanceof GraphQLError && APP_ERROR_CODES.has(String(current.extensions?.code))) return current;
    current = (current as { originalError?: unknown }).originalError;
  }
  return null;
}

export function createYogaServer(deps: ContextDeps) {
  const jars = new WeakMap<Request, CookieJar>();
  const isProd = deps.env.NODE_ENV === "production";

  const securityPlugin: Plugin<GraphQLContext> = {
    onRequest({ request, endResponse, fetchAPI }) {
      // CSRF: state-changing requests must be JSON (forces a CORS preflight cross-site,
      // and CORS is disabled), so HTML forms on other sites can't drive the API.
      if (request.method === "POST") {
        const type = request.headers.get("content-type") ?? "";
        if (!type.includes("application/json") && !type.includes("application/graphql-response+json")) {
          endResponse(new fetchAPI.Response(JSON.stringify({ errors: [{ message: "Unsupported content type" }] }), { status: 415 }));
          return;
        }
      }
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
      // Count each signed-in person on their own (by session), so people sharing a mobile network's
      // address don't use up each other's allowance. The address still has a generous ceiling.
      const session = /(?:^|;\s*)slm_session=([^;]+)/.exec(request.headers.get("cookie") ?? "")?.[1];
      const person = session ? hit(`global:s:${session.slice(-32)}`, LIMITS.global.limit, LIMITS.global.windowMs).allowed : true;
      const address = session
        ? hit(`global:addr:${ip}`, LIMITS.globalAddress.limit, LIMITS.global.windowMs).allowed
        : hit(`global:anon:${ip}`, LIMITS.global.limit, LIMITS.global.windowMs).allowed;
      if (!person || !address) {
        endResponse(new fetchAPI.Response(JSON.stringify({ errors: [{ message: "Too many requests", extensions: { code: "RATE_LIMITED" } }] }), { status: 429 }));
      }
    },
    onValidate({ addValidationRule, context }) {
      const variables = (context as { params?: { variables?: Record<string, unknown> } }).params?.variables ?? {};
      addValidationRule(depthLimitRule(deps.env.GRAPHQL_MAX_DEPTH));
      addValidationRule(complexityLimitRule(deps.env.GRAPHQL_MAX_COMPLEXITY, () => variables));
      addValidationRule(maxAliasesRule(30));
      if (!deps.env.introspection) addValidationRule(noIntrospectionRule());
    },
    onResponse({ request, response }) {
      const jar = jars.get(request);
      for (const header of jar?.setCookieHeaders() ?? []) response.headers.append("Set-Cookie", header);
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("X-Content-Type-Options", "nosniff");
    },
  };

  return createYoga<object, GraphQLContext>({
    schema: buildSchema(),
    graphqlEndpoint: "/api/graphql",
    cors: false,
    landingPage: false,
    graphiql: !isProd && deps.env.introspection ? { title: "SoftLifeMatch GraphQL" } : false,
    logging: deps.env.NODE_ENV === "test" ? false : "warn",
    context: async ({ request }) => {
      const ctx = await buildContext(deps, request);
      jars.set(request, ctx.jar);
      return ctx;
    },
    maskedErrors: {
      maskError(error, message, isDev) {
        const appError = findAppError(error);
        if (appError) return appError;
        reportError(error, { area: "graphql" });
        return new GraphQLError("Something went wrong on our side. Please try again.", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
            ...(isDev && error instanceof Error ? { devMessage: error.message } : {}),
          },
        });
        void message;
      },
    },
    plugins: [securityPlugin],
  });
}
