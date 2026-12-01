export const pushTypeDefs = /* GraphQL */ `
  "What the browser hands over when someone turns notifications on."
  input PushSubscriptionInput {
    endpoint: String!
    p256dh: String!
    auth: String!
  }

  extend type Query {
    "The key a browser needs to subscribe to this site's notifications."
    pushPublicKey: String!
  }

  extend type Mutation {
    savePushSubscription(input: PushSubscriptionInput!): Boolean!
    removePushSubscription(endpoint: String!): Boolean!
    "Sends a notification to your own devices, to check that they arrive."
    sendTestPush: Boolean!
  }
`;
