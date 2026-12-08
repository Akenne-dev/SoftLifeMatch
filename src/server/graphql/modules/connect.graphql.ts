export const discoveryTypeDefs = /* GraphQL */ `
  enum MatchReasonKind {
    INTENTION
    INTERESTS
    VALUES
    LIFESTYLE
    COMMUNICATION
    ACTIVITIES
    LOCATION
  }

  type MatchReason {
    kind: MatchReasonKind!
    label: String!
  }

  "A recommended person and an explanation of why they appear."
  type DiscoveryCard {
    profile: Profile!
    mode: ConnectionMode!
    availableModes: [ConnectionMode!]!
    reasons: [MatchReason!]!
    sharedInterests: [Interest!]!
    "Qualitative strength label (never a made-up percentage)."
    strength: String!
  }

  type DiscoveryResult {
    cards: [DiscoveryCard!]!
    mode: DiscoveryMode!
    poolExhausted: Boolean!
    "Why the pool may be empty (e.g. discovery switched off)."
    notice: String
  }

  input DiscoveryFilters {
    minAge: Int
    maxAge: Int
    city: String
    intentions: [Intention!]
    interestIds: [ID!]
  }

  type CompatibilityExplanation {
    profile: Profile!
    mode: ConnectionMode!
    intentionCompatible: Boolean!
    intentionAlignment: String!
    sharedInterests: [Interest!]!
    highlights: [String!]!
    differences: [String!]!
    disclaimer: String!
  }

  enum LikeDirection {
    RECEIVED
    SENT
  }

  type Like {
    id: ID!
    mode: ConnectionMode!
    comment: String
    createdAt: DateTime!
    profile: Profile
  }

  type LikeConnection {
    nodes: [Like!]!
    pageInfo: PageInfo!
  }

  type LikeResult {
    like: Like!
    match: Match
    isNewMatch: Boolean!
  }

  input SendLikeInput {
    profileId: ID!
    mode: ConnectionMode!
    comment: String
    "Optional context, e.g. the prompt or vibe answer being liked."
    contextKind: String
    contextKey: String
  }

  type Match {
    id: ID!
    mode: ConnectionMode!
    source: String!
    createdAt: DateTime!
    endedAt: DateTime
    otherProfile: Profile
    conversationId: ID
    lastMessage: Message
    unreadCount: Int!
    journey: ConnectionJourney
  }

  type MatchConnection {
    nodes: [Match!]!
    pageInfo: PageInfo!
  }

  type Community {
    id: ID!
    slug: String!
    name: String!
    description: String!
    city: String
    category: ActivityCategory
    memberCount: Int!
    isMember: Boolean!
    "Whether you created it."
    isMine: Boolean!
    "The group chat, visible to members."
    conversationId: ID
    creator: Profile
    createdAt: DateTime!
  }

  input CommunityInput {
    name: String!
    description: String!
    city: String
    categoryId: ID
  }

  type MemberSearchResult {
    nodes: [Profile!]!
    hasMore: Boolean!
  }

  extend type Query {
    "Every member you can see, whatever your preferences, most recently active first."
    searchMembers(search: String, city: String, first: Int = 24): MemberSearchResult!
    discoverProfiles(mode: DiscoveryMode, limit: Int = 10, filters: DiscoveryFilters): DiscoveryResult!
    recommendedProfiles(limit: Int = 6): [DiscoveryCard!]!
    dailyConnection: DiscoveryCard
    discoverCommunities(city: String): [Community!]!
    compatibilityExplanation(profileId: ID!, mode: ConnectionMode): CompatibilityExplanation!
    myLikes(direction: LikeDirection = RECEIVED, mode: ConnectionMode, first: Int = 20, after: String): LikeConnection!
    myMatches(mode: ConnectionMode, first: Int = 30, after: String): MatchConnection!
    matchDetails(id: ID!): Match
  }

  extend type Mutation {
    sendLike(input: SendLikeInput!): LikeResult!
    passProfile(profileId: ID!, mode: ConnectionMode!): Boolean!
    undoLike(profileId: ID!, mode: ConnectionMode!): Boolean!
    unmatch(matchId: ID!, reason: String): Boolean!
    createCommunity(input: CommunityInput!): Community!
    joinCommunity(communityId: ID!): Community!
    leaveCommunity(communityId: ID!): Community!
    deleteCommunity(communityId: ID!): Boolean!
    reportCommunity(communityId: ID!, reason: ReportReason!, details: String): Report!
  }
`;

export const messagingTypeDefs = /* GraphQL */ `
  enum ConversationKind {
    MATCH
    ACTIVITY
    DOUBLE_DATE
    CHEMISTRY
    COMMUNITY
  }

  enum MessageKind {
    TEXT
    VOICE
    IMAGE
    GIFT
    SYSTEM
    CHALLENGE
  }

  type ConversationMember {
    profile: Profile
    userId: ID!
    isMe: Boolean!
  }

  type Conversation {
    id: ID!
    kind: ConversationKind!
    title: String!
    members: [ConversationMember!]!
    otherProfile: Profile
    lastMessage: Message
    unreadCount: Int!
    closed: Boolean!
    canSend: Boolean!
    matchId: ID
    matchMode: ConnectionMode
    activityId: ID
    "For an activity's group chat: the member who created the activity."
    hostId: ID
    "For an activity's group chat: its cover picture, if it has one."
    imageUrl: String
    updatedAt: DateTime!
  }

  type ConversationConnection {
    nodes: [Conversation!]!
    pageInfo: PageInfo!
  }

  type GiftMessageInfo {
    slug: String!
    name: String!
    emoji: String
  }

  "The message being answered, shown above a reply."
  type MessageReply {
    id: ID!
    senderName: String!
    isMine: Boolean!
    preview: String!
    deleted: Boolean!
  }

  type Message {
    id: ID!
    conversationId: ID!
    senderId: ID!
    sender: Profile
    isMine: Boolean!
    kind: MessageKind!
    body: String
    mediaUrl: String
    gift: GiftMessageInfo
    "Recipient-side safety tip when the message matched a scam pattern."
    safetyTip: String
    edited: Boolean!
    editedAt: DateTime
    replyTo: MessageReply
    createdAt: DateTime!
    deleted: Boolean!
    readByOthers: Boolean!
  }

  type MessageConnection {
    nodes: [Message!]!
    pageInfo: PageInfo!
  }

  type TypingEvent {
    conversationId: ID!
    profile: Profile
    typing: Boolean!
  }

  input SendMessageInput {
    conversationId: ID!
    body: String
    kind: MessageKind = TEXT
    uploadToken: String
    "Client-generated id; retries with the same id never create duplicates."
    clientId: String!
    "The message this one answers."
    replyToId: ID
  }

  extend type Query {
    conversations(first: Int = 30, after: String): ConversationConnection!
    conversation(id: ID!): Conversation
    "Newest first; pass the previous endCursor as 'before' to load older messages."
    messages(conversationId: ID!, first: Int = 30, before: String): MessageConnection!
  }

  extend type Mutation {
    sendMessage(input: SendMessageInput!): Message!
    markMessageRead(conversationId: ID!): Boolean!
    deleteMessage(messageId: ID!): Boolean!
    "Change the text of a message you sent. It is then marked as edited."
    editMessage(messageId: ID!, body: String!): Message!
    setTyping(conversationId: ID!, typing: Boolean!): Boolean!
  }

  extend type Subscription {
    "New messages in your conversations (optionally one conversation)."
    messageReceived(conversationId: ID): Message!
    typingStatus(conversationId: ID!): TypingEvent!
  }
`;

export const activityTypeDefs = /* GraphQL */ `
  enum ActivityIntention {
    FRIENDSHIP
    DATING
    OPEN
  }

  enum ActivityStatus {
    OPEN
    FULL
    CANCELLED
    COMPLETED
    REMOVED
  }

  enum ActivityRequestStatus {
    PENDING
    APPROVED
    DECLINED
    WITHDRAWN
  }

  type ActivityCategory {
    id: ID!
    slug: String!
    name: String!
    icon: String!
    tone: String!
  }

  type ActivityRequest {
    id: ID!
    status: ActivityRequestStatus!
    message: String
    createdAt: DateTime!
    profile: Profile
  }

  type Activity {
    id: ID!
    title: String!
    description: String!
    category: ActivityCategory!
    startsAt: DateTime!
    endsAt: DateTime
    areaLabel: String!
    city: String!
    maxParticipants: Int!
    participantCount: Int!
    spotsLeft: Int!
    "The cover picture, added by the host or by staff."
    imageUrl: String
    "The public event this plan is going to, if it is a Go Together."
    externalEvent: PublicEvent
    intention: ActivityIntention!
    status: ActivityStatus!
    host: Profile
    isHost: Boolean!
    isParticipant: Boolean!
    myRequestStatus: ActivityRequestStatus
    participants: [Profile!]!
    "Only visible to the host."
    pendingRequests: [ActivityRequest!]!
    "Only visible to approved participants."
    conversationId: ID
    safetyTips: [String!]!
    cancelReason: String
    createdAt: DateTime!
  }

  type ActivityConnection {
    nodes: [Activity!]!
    pageInfo: PageInfo!
  }

  input ActivityFilter {
    categoryId: ID
    city: String
    intention: ActivityIntention
    from: DateTime
    to: DateTime
    "Only plans that are going to this public event (Go Together)."
    externalEventId: ID
  }

  input ActivityInput {
    categoryId: ID!
    title: String!
    description: String!
    startsAt: DateTime!
    endsAt: DateTime
    areaLabel: String!
    city: String!
    maxParticipants: Int!
    intention: ActivityIntention!
    "Set when this plan is a Go Together for a public event."
    externalEventId: ID
  }

  extend type Query {
    activityCategories: [ActivityCategory!]!
    activities(filter: ActivityFilter, first: Int = 20, after: String): ActivityConnection!
    "Personalised: your city and interests first."
    discoverActivities(first: Int = 12): [Activity!]!
    activity(id: ID!): Activity
    myActivities: [Activity!]!
  }

  extend type Mutation {
    createActivity(input: ActivityInput!): Activity!
    "Set the cover picture. Only the host, or staff, can."
    setActivityImage(activityId: ID!, uploadToken: String!): Activity!
    removeActivityImage(activityId: ID!): Activity!
    updateActivity(id: ID!, input: ActivityInput!): Activity!
    requestToJoinActivity(activityId: ID!, message: String): Activity!
    withdrawActivityRequest(activityId: ID!): Activity!
    approveActivityRequest(requestId: ID!): Activity!
    declineActivityRequest(requestId: ID!): Activity!
    leaveActivity(activityId: ID!): Activity!
    cancelActivity(activityId: ID!, reason: String!): Activity!
  }
`;

export const chemistryTypeDefs = /* GraphQL */ `
  enum ChemistryStage {
    BLIND_INTRO
    QUESTIONS
    THIS_OR_THAT
    VOICE
    REVEAL
    CONNECTED
    ENDED
  }

  type ChemistryPrompt {
    key: String!
    prompt: String!
    kind: String!
    options: [String!]!
    optional: Boolean!
    myAnswer: String
    "Revealed only after you've answered the same prompt."
    partnerAnswer: String
    partnerAnswered: Boolean!
  }

  type ChemistryPartner {
    alias: String!
    avatarSeed: String!
    revealed: Boolean!
    "Only after BOTH people chose to reveal."
    profile: Profile
    sharedInterestCount: Int!
  }

  type ChemistrySession {
    id: ID!
    stage: ChemistryStage!
    stageNumber: Int!
    partner: ChemistryPartner!
    prompts: [ChemistryPrompt!]!
    history: [ChemistryPrompt!]!
    iAdvanced: Boolean!
    partnerAdvanced: Boolean!
    iRevealed: Boolean!
    partnerRevealed: Boolean!
    iAccepted: Boolean!
    partnerAccepted: Boolean!
    matchId: ID
    matchingAnswers: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type ChemistryQueueStatus {
    queued: Boolean!
    paused: Boolean!
    joinedAt: DateTime
    "Whole seconds the person has genuinely been waiting."
    waitingSeconds: Int!
  }

  type ChemistryStartResult {
    session: ChemistrySession
    queued: Boolean!
    message: String!
    status: ChemistryQueueStatus!
  }

  extend type Query {
    chemistrySessions: [ChemistrySession!]!
    chemistrySession(id: ID!): ChemistrySession
    chemistryQueued: Boolean!
    chemistryQueue: ChemistryQueueStatus!
  }

  extend type Mutation {
    startChemistrySession: ChemistryStartResult!
    leaveChemistryQueue: Boolean!
    pauseChemistryQueue: ChemistryQueueStatus!
    submitChemistryAnswer(sessionId: ID!, questionKey: String!, answer: String!): ChemistrySession!
    advanceChemistryStage(sessionId: ID!): ChemistrySession!
    revealProfile(sessionId: ID!): ChemistrySession!
    acceptChemistryConnection(sessionId: ID!): ChemistrySession!
    endChemistrySession(sessionId: ID!): Boolean!
  }
`;
