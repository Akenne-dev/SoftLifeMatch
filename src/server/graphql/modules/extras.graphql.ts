export const extrasTypeDefs = /* GraphQL */ `
  type OwambeStatus {
    live: Boolean!
    startsAt: DateTime!
    endsAt: DateTime!
    bonusAmount: Float!
    canClaimBonus: Boolean!
  }

  type GoldenHour {
    revealed: Boolean!
    revealAt: DateTime!
    closesAt: DateTime!
  }

  type Vouch {
    id: ID!
    body: String!
    author: Profile!
    createdAt: DateTime!
  }

  type ShopItem {
    key: String!
    name: String!
    description: String!
    "Real money, in kobo."
    priceKobo: Int!
    priceLabel: String!
    "False until secure payments (Paystack) are switched on."
    purchasable: Boolean!
    owned: Boolean!
    equipped: Boolean!
  }

  type WeeklyWrapped {
    name: String!
    streak: Int!
    likesReceived: Int!
    matchesMade: Int!
    messagesSent: Int!
    vibeAnswers: Int!
    giftsReceived: Int!
    dashedOut: Float!
    dashedIn: Float!
    title: String
  }

  type DateSpot {
    name: String!
    area: String!
    kind: String!
    note: String!
  }

  type DateBet {
    id: ID!
    matchId: ID!
    amount: Float!
    status: String!
    proposedByMe: Boolean!
    "Set once it was played: true if I'm the one who paid."
    iPaid: Boolean
  }

  type TwoTruthsGame {
    id: ID!
    authorName: String!
    authorIsMe: Boolean!
    statements: [String!]!
    done: Boolean!
    "The lie. Only shown to the author, and to the guesser after they've guessed."
    lieIndex: Int
    myGuess: Int
    guessedRight: Boolean
  }

  extend type Profile {
    vouches: [Vouch!]!
    vouchCount: Int!
    mood: String
    frame: String
    voiceIntroUrl: String
    "The cover picture above the profile, if one was added."
    coverUrl: String
  }

  extend type Conversation {
    slowReveal: Boolean!
    "From 0 (fully blurred) to 1 (clear), growing as the two of you chat."
    revealProgress: Float!
    twoTruths: TwoTruthsGame
  }

  extend type Query {
    owambe: OwambeStatus!
    goldenHour: GoldenHour!
    shopItems: [ShopItem!]!
    weeklyWrapped: WeeklyWrapped!
    dateSpots(city: String): [DateSpot!]!
    dateBet(matchId: ID!): DateBet
  }

  extend type Mutation {
    claimOwambeBonus: Float!
    writeVouch(subjectId: ID!, body: String!): Vouch!
    removeVouch(id: ID!): Boolean!
    setMood(mood: String): String
    "Starts a Paystack checkout for a frame. The frame is unlocked only once the payment is verified."
    buyShopItem(key: String!): CheckoutSession!
    equipShopItem(key: String): Boolean!
    setSlowReveal(matchId: ID!, enabled: Boolean!): Boolean!
    saveVoiceIntro(uploadToken: String!): String!
    "Sets the cover picture above your profile. Returns its address."
    saveCoverPhoto(uploadToken: String!): String!
    removeCoverPhoto: Boolean!
    removeVoiceIntro: Boolean!
    proposeDateBet(matchId: ID!, amount: Float!): DateBet!
    answerDateBet(id: ID!, accept: Boolean!): DateBet!
    startTwoTruths(conversationId: ID!, statements: [String!]!, lieIndex: Int!): TwoTruthsGame!
    guessTwoTruths(id: ID!, guess: Int!): TwoTruthsGame!
  }
`;
