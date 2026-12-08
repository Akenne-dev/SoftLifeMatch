export const giftTypeDefs = /* GraphQL */ `
  enum GiftCategory {
    FREE
    PREMIUM
    FRIENDSHIP
    ACTIVITY
  }

  enum GiftDirection {
    SENT
    RECEIVED
  }

  enum GiftAudience {
    ROMANTIC
    FRIENDLY
    EVERYONE
  }

  type Gift {
    id: ID!
    slug: String!
    name: String!
    description: String!
    category: GiftCategory!
    isPremium: Boolean!
    priceKobo: Int
    priceLabel: String
    romantic: Boolean!
    "Who it suits: dating connections, friends, or anyone."
    audience: GiftAudience!
    icon: String!
    tone: String!
    animation: String!
    weeklyAllowance: Int!
    "False for premium gifts until verified payments are live."
    available: Boolean!
    availabilityNote: String
  }

  type GiftInventoryItem {
    gift: Gift!
    quantity: Int!
  }

  type GiftInventory {
    "Gifts others have sent you, counted by kind. A keepsake: they can't be sent on."
    received: [GiftShowcaseItem!]!
    items: [GiftInventoryItem!]!
    canClaimWeekly: Boolean!
    nextClaimAt: DateTime!
    weeklyAllowanceTotal: Int!
  }

  type GiftTransaction {
    id: ID!
    gift: Gift!
    message: String
    direction: GiftDirection!
    counterpart: Profile
    showOnProfile: Boolean!
    createdAt: DateTime!
  }

  type GiftTransactionConnection {
    nodes: [GiftTransaction!]!
    pageInfo: PageInfo!
  }

  type GiftShowcaseItem {
    gift: Gift!
    count: Int!
  }

  input SendGiftInput {
    recipientId: ID!
    giftId: ID!
    message: String
    "Client-generated; retrying with the same key never sends twice."
    idempotencyKey: String!
  }

  extend type Query {
    giftCatalogue: [Gift!]!
    myGiftInventory: GiftInventory!
    giftHistory(direction: GiftDirection, first: Int = 20, after: String): GiftTransactionConnection!
  }

  extend type Mutation {
    claimWeeklyGifts: GiftInventory!
    sendGift(input: SendGiftInput!): GiftTransaction!
    "Recipient acknowledges a gift and chooses whether it shows on their profile."
    receiveGift(transactionId: ID!, showOnProfile: Boolean!): GiftTransaction!
  }
`;

export const journeyTypeDefs = /* GraphQL */ `
  enum JourneyStageKey {
    SPARK
    BREAKING_THE_ICE
    GETTING_COMFORTABLE
    GROWING_CLOSER
    REAL_CONNECTION
    SOMETHING_SPECIAL
  }

  enum RelationshipStatus {
    NONE
    TALKING
    DATING
    EXCLUSIVE
    IN_A_RELATIONSHIP
    CLOSE_FRIENDS
    BESTIES
  }

  enum MutualMilestoneKey {
    FIRST_DATE_PLANNED
    MET_IN_PERSON
    INTENTIONS_ALIGNED
    SOMETHING_SPECIAL
  }

  type JourneyStage {
    stage: Int!
    key: JourneyStageKey!
    title: String!
    description: String!
    reached: Boolean!
  }

  type Milestone {
    key: String!
    title: String!
    description: String!
    kind: String!
    achieved: Boolean!
    achievedAt: DateTime
    confirmedByMe: Boolean!
    confirmedByThem: Boolean!
  }

  type ConnectionJourney {
    matchId: ID!
    mode: ConnectionMode!
    stage: Int!
    stageKey: JourneyStageKey!
    stages: [JourneyStage!]!
    milestones: [Milestone!]!
    paused: Boolean!
    hiddenByMe: Boolean!
    relationshipStatus: RelationshipStatus!
    proposedStatus: RelationshipStatus
    proposedByMe: Boolean
    availableStatuses: [RelationshipStatus!]!
    anniversaryOn: Date
    remindersEnabled: Boolean!
    suggestions: [String!]!
  }

  input JourneySettingsInput {
    paused: Boolean
    hidden: Boolean
    remindersEnabled: Boolean
  }

  type ChallengeQuestion {
    key: String!
    prompt: String!
    kind: String!
    options: [String!]!
  }

  type Challenge {
    id: ID!
    slug: String!
    title: String!
    description: String!
    audience: String!
    icon: String!
    questions: [ChallengeQuestion!]!
  }

  type ChallengeAnswer {
    key: String!
    answer: String!
  }

  type ChallengeRun {
    id: ID!
    challenge: Challenge!
    matchId: ID
    startedByMe: Boolean!
    myAnswers: [ChallengeAnswer!]!
    "Revealed after you complete it too."
    partnerAnswers: [ChallengeAnswer!]!
    iCompleted: Boolean!
    partnerCompleted: Boolean!
    completedAt: DateTime
    createdAt: DateTime!
  }

  input ChallengeAnswerInput {
    key: String!
    answer: String!
  }

  enum StreakKind {
    VIBE_CHECK
    FRIENDSHIP
    CHEMISTRY
    ACTIVITY
    WEEKLY_CHALLENGE
  }

  type Streak {
    kind: StreakKind!
    currentCount: Int!
    longestCount: Int!
    lastActivityOn: Date
    activeToday: Boolean!
  }

  type Achievement {
    key: String!
    title: String!
    description: String!
    icon: String!
    progress: Int!
    target: Int!
    earned: Boolean!
  }

  extend type Query {
    connectionJourney(matchId: ID!): ConnectionJourney!
    connectionMilestones(matchId: ID!): [Milestone!]!
    challenges(audience: String): [Challenge!]!
    challengeRuns(matchId: ID!): [ChallengeRun!]!
    myStreaks: [Streak!]!
    myAchievements: [Achievement!]!
  }

  extend type Mutation {
    updateConnectionProgress(matchId: ID!, input: JourneySettingsInput!): ConnectionJourney!
    confirmMilestone(matchId: ID!, key: MutualMilestoneKey!, confirmed: Boolean!): ConnectionJourney!
    "Proposes a shared label; it applies only when both people agree."
    updateRelationshipStatus(matchId: ID!, status: RelationshipStatus!): ConnectionJourney!
    respondToRelationshipStatus(matchId: ID!, accept: Boolean!): ConnectionJourney!
    setAnniversary(matchId: ID!, date: Date): ConnectionJourney!
    startChallenge(challengeId: ID!, matchId: ID!): ChallengeRun!
    completeChallenge(runId: ID!, answers: [ChallengeAnswerInput!]!): ChallengeRun!
  }
`;

export const aiTypeDefs = /* GraphQL */ `
  enum AiSource {
    "Generated by the configured AI model."
    AI
    "Built-in suggestions, used when AI isn't configured."
    TEMPLATE
  }

  type AiSuggestions {
    suggestions: [String!]!
    source: AiSource!
    notice: String
    "Real places and upcoming events that back up date ideas. Never invented."
    verified: [VerifiedIdea!]!
  }

  enum VerifiedIdeaKind {
    PLACE
    EVENT
  }

  type VerifiedIdea {
    kind: VerifiedIdeaKind!
    title: String!
    detail: String!
    "For events: the organiser's page."
    link: String
  }

  "One concrete way to make your own profile clearer. Suggestions only: nothing is changed for you."
  type ProfileBoostTip {
    key: String!
    area: String!
    title: String!
    detail: String!
    "Where in the app to act on it."
    href: String!
    done: Boolean!
  }

  input BioSuggestionInput {
    currentBio: String
    tone: String
    highlights: [String!]
  }

  input DateIdeasInput {
    matchId: ID
    city: String
    budget: String
    vibe: String
  }

  extend type Mutation {
    generateBioSuggestions(input: BioSuggestionInput!): AiSuggestions!
    "tone: playful, flirty (dating only), warm, deep or funny."
    generateConversationStarters(matchId: ID!, tone: String): AiSuggestions!
    suggestDateIdeas(input: DateIdeasInput!): AiSuggestions!
    explainCompatibility(profileId: ID!): AiSuggestions!
  }

  extend type Query {
    "Ways to strengthen your own profile, worked out from what it already has."
    profileBoost: [ProfileBoostTip!]!
  }
`;

export const notificationTypeDefs = /* GraphQL */ `
  type Notification {
    id: ID!
    kind: String!
    title: String!
    body: String
    link: String
    readAt: DateTime
    createdAt: DateTime!
  }

  type NotificationConnection {
    nodes: [Notification!]!
    pageInfo: PageInfo!
  }

  type UnreadCounts {
    notifications: Int!
    messages: Int!
    likes: Int!
    "People waiting for the viewer to answer their request to join an activity."
    activityRequests: Int!
  }

  extend type Query {
    notifications(first: Int = 20, after: String, unreadOnly: Boolean = false): NotificationConnection!
    unreadCounts: UnreadCounts!
  }

  extend type Mutation {
    "Marks one notification read, or all when id is omitted."
    markNotificationRead(id: ID): Boolean!
  }

  extend type Subscription {
    notificationReceived: Notification!
  }
`;
