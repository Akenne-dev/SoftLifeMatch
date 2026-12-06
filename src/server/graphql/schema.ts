import { createSchema } from "graphql-yoga";
import type { GraphQLContext } from "./context";
import { accountTypeDefs } from "./modules/account.graphql";
import { accountResolvers } from "./modules/account.resolvers";
import { activityResolvers } from "./modules/activities.resolvers";
import { adminResolvers } from "./modules/admin.resolvers";
import { aiResolvers } from "./modules/ai.resolvers";
import { baseTypeDefs } from "./modules/base.graphql";
import { chemistryResolvers } from "./modules/chemistry.resolvers";
import { activityTypeDefs, chemistryTypeDefs, discoveryTypeDefs, messagingTypeDefs } from "./modules/connect.graphql";
import { communityResolvers } from "./modules/communities.resolvers";
import { discoveryResolvers } from "./modules/discovery.resolvers";
import { doubleDateResolvers } from "./modules/doubleDates.resolvers";
import { aiTypeDefs, giftTypeDefs, journeyTypeDefs, notificationTypeDefs } from "./modules/engage.graphql";
import { giftResolvers } from "./modules/gifts.resolvers";
import { journeyResolvers } from "./modules/journey.resolvers";
import { messagingResolvers } from "./modules/messaging.resolvers";
import { notificationResolvers } from "./modules/notifications.resolvers";
import { paymentResolvers } from "./modules/payments.resolvers";
import { loveDnaTypeDefs, profileTypeDefs, vibeTypeDefs } from "./modules/profile.graphql";
import { profileResolvers } from "./modules/profile.resolvers";
import { pushTypeDefs } from "./modules/push.graphql";
import { pushResolvers } from "./modules/push.resolvers";
import { eventsResolvers } from "./modules/events.resolvers";
import { eventsTypeDefs } from "./modules/events.graphql";
import { extrasResolvers } from "./modules/extras.resolvers";
import { extrasTypeDefs } from "./modules/extras.graphql";
import { safetyResolvers } from "./modules/safety.resolvers";
import { softCashResolvers } from "./modules/softcash.resolvers";
import { softCashTypeDefs } from "./modules/softcash.graphql";
import { adminTypeDefs, doubleDateTypeDefs, paymentTypeDefs, safetyTypeDefs } from "./modules/trust.graphql";
import { DateScalar, DateTimeScalar } from "./util";

export const typeDefs = [
  baseTypeDefs,
  accountTypeDefs,
  profileTypeDefs,
  loveDnaTypeDefs,
  vibeTypeDefs,
  discoveryTypeDefs,
  messagingTypeDefs,
  activityTypeDefs,
  chemistryTypeDefs,
  giftTypeDefs,
  journeyTypeDefs,
  aiTypeDefs,
  notificationTypeDefs,
  safetyTypeDefs,
  paymentTypeDefs,
  doubleDateTypeDefs,
  adminTypeDefs,
  pushTypeDefs,
  softCashTypeDefs,
  extrasTypeDefs,
  eventsTypeDefs,
];

const moduleResolvers = [
  accountResolvers,
  profileResolvers,
  discoveryResolvers,
  messagingResolvers,
  activityResolvers,
  chemistryResolvers,
  giftResolvers,
  journeyResolvers,
  communityResolvers,
  aiResolvers,
  notificationResolvers,
  safetyResolvers,
  paymentResolvers,
  doubleDateResolvers,
  adminResolvers,
  pushResolvers,
  softCashResolvers,
  extrasResolvers,
  eventsResolvers,
];

export function buildSchema() {
  return createSchema<GraphQLContext>({
    typeDefs,
    // Codegen's typed Resolvers and graphql-tools' IResolvers describe the same
    // runtime shape; the cast bridges the two type systems at this one point.
    resolvers: [{ DateTime: DateTimeScalar, Date: DateScalar }, ...(moduleResolvers as object[])] as Parameters<typeof createSchema<GraphQLContext>>[0]["resolvers"],
  });
}
