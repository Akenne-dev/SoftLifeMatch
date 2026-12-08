/**
 * The operations live in src/graphql/operations/softcash.graphql. Each one is imported on its own from the
 * generated file, so a page only downloads the queries it uses (run `npm run codegen` after editing them).
 */
export { MySoftCashDocument as MySoftCashQuery } from "../generated/docs/MySoftCashDocument";
export { SoftCashPageDocument as SoftCashPageQuery } from "../generated/docs/SoftCashPageDocument";
export { SoftCashRankingFieldsFragmentDoc as SoftCashRankingFields } from "../generated/docs/SoftCashRankingFieldsFragmentDoc";
export { SoftCashPeopleDocument as SoftCashPeopleQuery } from "../generated/docs/SoftCashPeopleDocument";
export { RequestSoftCashDocument as RequestSoftCashMutation } from "../generated/docs/RequestSoftCashDocument";
export { AnswerSoftCashRequestDocument as AnswerSoftCashRequestMutation } from "../generated/docs/AnswerSoftCashRequestDocument";
export { MarkSoftCashWelcomeSeenDocument as MarkSoftCashWelcomeSeenMutation } from "../generated/docs/MarkSoftCashWelcomeSeenDocument";
export { SendSoftCashDocument as SendSoftCashMutation } from "../generated/docs/SendSoftCashDocument";
