/**
 * The operations live in src/graphql/operations/events.graphql. Each one is imported on its own from the
 * generated file, so a page only downloads the queries it uses (run `npm run codegen` after editing them).
 */
export { PublicEventCardFieldsFragmentDoc as PublicEventCardFields } from "../generated/docs/PublicEventCardFieldsFragmentDoc";
export { PublicEventsDocument as PublicEventsQuery } from "../generated/docs/PublicEventsDocument";
export { NowShowingDocument as NowShowingQuery } from "../generated/docs/NowShowingDocument";
export { EventCitiesDocument as EventCitiesQuery } from "../generated/docs/EventCitiesDocument";
export { PublicEventDetailDocument as PublicEventDetailQuery } from "../generated/docs/PublicEventDetailDocument";
export { SetActivityImageDocument as SetActivityImageMutation } from "../generated/docs/SetActivityImageDocument";
export { RemoveActivityImageDocument as RemoveActivityImageMutation } from "../generated/docs/RemoveActivityImageDocument";
export { AdminEventsPageDocument as AdminEventsPageQuery } from "../generated/docs/AdminEventsPageDocument";
export { AdminCreateExternalEventDocument as AdminCreateExternalEventMutation } from "../generated/docs/AdminCreateExternalEventDocument";
export { AdminSetEventHiddenDocument as AdminSetEventHiddenMutation } from "../generated/docs/AdminSetEventHiddenDocument";
export { AdminRunEventSyncDocument as AdminRunEventSyncMutation } from "../generated/docs/AdminRunEventSyncDocument";
export { AdminAddEventCityDocument as AdminAddEventCityMutation } from "../generated/docs/AdminAddEventCityDocument";
export { AdminSetEventCityActiveDocument as AdminSetEventCityActiveMutation } from "../generated/docs/AdminSetEventCityActiveDocument";
