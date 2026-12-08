/**
 * The operations live in src/graphql/operations/push.graphql. Each one is imported on its own from the
 * generated file, so a page only downloads the queries it uses (run `npm run codegen` after editing them).
 */
export { PushPublicKeyDocument as PushPublicKeyQuery } from "../generated/docs/PushPublicKeyDocument";
export { SavePushSubscriptionDocument as SavePushSubscriptionMutation } from "../generated/docs/SavePushSubscriptionDocument";
export { RemovePushSubscriptionDocument as RemovePushSubscriptionMutation } from "../generated/docs/RemovePushSubscriptionDocument";
export { SendTestPushDocument as SendTestPushMutation } from "../generated/docs/SendTestPushDocument";
