export const softCashTypeDefs = /* GraphQL */ `
  enum SoftCashStyle {
    DASH
    SPRAY
    SHOWER
  }

  enum SoftCashBoard {
    GENEROUS
    ADORED
  }

  "Pretend money for fun. Not real money."
  type SoftCashWallet {
    balance: Float!
    totalSent: Float!
    totalReceived: Float!
    title: String
    startingAmount: Float!
    minimumSend: Float!
    dailyCapPerPerson: Float!
    nextRefillAt: DateTime!
    "Whether the member has seen the welcome message about their starting money."
    welcomeSeen: Boolean!
  }

  type SoftCashTransfer {
    id: ID!
    direction: String!
    counterpart: Profile!
    amount: Float!
    style: SoftCashStyle!
    note: String
    createdAt: DateTime!
  }

  type SoftCashRanking {
    rank: Int!
    profile: Profile!
    amount: Float!
    title: String
  }

  "Someone asking you for pretend money. You can dash it or ignore it."
  type SoftCashRequest {
    id: ID!
    from: Profile!
    amount: Float!
    note: String
    createdAt: DateTime!
  }

  extend type Profile {
    "Total pretend money this person has received."
    softCashReceived: Float!
    softCashTitle: String
  }

  extend type Query {
    mySoftCash: SoftCashWallet!
    mySoftCashHistory: [SoftCashTransfer!]!
    mySoftCashRequests: [SoftCashRequest!]!
    softCashLeaderboard(board: SoftCashBoard!): [SoftCashRanking!]!
  }

  extend type Mutation {
    sendSoftCash(recipientId: ID!, amount: Float!, style: SoftCashStyle!, note: String): SoftCashWallet!
    "Abeg: ask someone for pretend money."
    markSoftCashWelcomeSeen: Boolean!
    requestSoftCash(targetId: ID!, amount: Float!, note: String): Boolean!
    answerSoftCashRequest(id: ID!, accept: Boolean!): SoftCashWallet!
  }
`;
