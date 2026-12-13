export const profileTypeDefs = /* GraphQL */ `
  "A public-facing profile. Fields respect the owner's privacy settings."
  type Profile {
    id: ID!
    displayName: String!
    age: Int
    "Day and month, like 14 March. Only when the person turned it on. Never the year."
    birthday: String
    city: String
    countryCode: String!
    bio: String
    gender: Gender
    genderLabel: String
    pronouns: String
    occupation: String
    education: String
    photos: [Photo!]!
    avatarSeed: String!
    interests: [Interest!]!
    intentions: [Intention!]!
    energyLevels: [Int!]!
    datingEnabled: Boolean!
    friendshipEnabled: Boolean!
    currentMode: DiscoveryMode!
    communicationStyle: CommunicationStyle
    loveLanguages: [String!]!
    coreValues: [String!]!
    favouriteActivities: [String!]!
    lifestyle: [LifestyleEntry!]!
    prompts: [ProfilePrompt!]!
    loveDna: LoveDnaResult
    vibeAnswers(limit: Int = 6): [VibeAnswer!]!
    isPhotoVerified: Boolean!
    badges: [Badge!]!
    "How many members have liked this profile."
    likeCount: Int!
    likedByViewer: Boolean!
    "Total gifts received. Which gifts they were is not shown."
    giftsReceivedCount: Int!
    lastActiveLabel: String
    isMe: Boolean!
    relationship: ProfileRelationship
  }

  type ProfileRelationship {
    likedByMe: [ConnectionMode!]!
    likesMe: [ConnectionMode!]!
    matchId: ID
    matchMode: ConnectionMode
    conversationId: ID
    blockedByMe: Boolean!
  }

  type Photo {
    id: ID!
    url: String
    avatarSeed: String!
    position: Int!
    moderationStatus: ModerationStatus!
  }

  type Interest {
    id: ID!
    slug: String!
    name: String!
    category: String!
    icon: String!
  }

  type LifestyleEntry {
    key: String!
    value: String!
  }

  type ProfilePrompt {
    key: String!
    prompt: String!
    answer: String!
  }

  type PromptTemplate {
    key: String!
    prompt: String!
  }

  type Badge {
    key: String!
    title: String!
    awardedAt: DateTime!
  }

  type PrivacySettings {
    profileVisibility: ProfileVisibility!
    showAge: Boolean!
    "Show your birthday as a day and month, like 14 March. The year is never shown."
    showBirthday: Boolean!
    showCity: Boolean!
    showReceivedGifts: Boolean!
    vibeAnswersVisibility: SectionVisibility!
    loveDnaVisibility: SectionVisibility!
    allowGiftsFrom: GiftPermission!
    allowCompliments: Boolean!
    streaksEnabled: Boolean!
    readReceipts: Boolean!
    showOnlineStatus: Boolean!
    shareLoveDnaPublicly: Boolean!
    analyticsConsent: Boolean!
  }

  type DiscoveryPreferences {
    mode: ConnectionMode!
    discoverable: Boolean!
    minAge: Int!
    maxAge: Int!
    genders: [Gender!]!
    maxDistanceKm: Int
    sameCountryOnly: Boolean!
    acceptableIntentions: [Intention!]!
  }

  type SignedUpload {
    uploadUrl: String!
    method: String!
    headers: [HttpHeader!]!
    token: String!
    maxBytes: Int!
    expiresAt: DateTime!
  }

  type HttpHeader {
    name: String!
    value: String!
  }

  type VerificationStatus {
    kind: String!
    status: String!
    poseHint: String
    reviewNote: String
    "True once the member has sent their selfie and it is waiting for a moderator."
    selfieSubmitted: Boolean!
    createdAt: DateTime
  }

  input LifestyleInput {
    key: String!
    value: String!
  }

  input UpdateProfileInput {
    displayName: String
    bio: String
    gender: Gender
    genderLabel: String
    pronouns: String
    city: String
    region: String
    countryCode: String
    occupation: String
    education: String
    communicationStyle: CommunicationStyle
    loveLanguages: [String!]
    coreValues: [String!]
    favouriteActivities: [String!]
    lifestyle: [LifestyleInput!]
    datingEnabled: Boolean
    friendshipEnabled: Boolean
  }

  input PromptInput {
    key: String!
    answer: String!
  }

  input OnboardingInput {
    profile: UpdateProfileInput!
    intentions: [Intention!]!
    energyLevels: [Int!]!
    interestIds: [ID!]!
    prompts: [PromptInput!]!
    datingPreferences: DiscoveryPreferencesInput
    friendshipPreferences: DiscoveryPreferencesInput
  }

  input DiscoveryPreferencesInput {
    mode: ConnectionMode!
    discoverable: Boolean!
    minAge: Int!
    maxAge: Int!
    genders: [Gender!]!
    maxDistanceKm: Int
    sameCountryOnly: Boolean!
    acceptableIntentions: [Intention!]!
  }

  input UploadRequestInput {
    purpose: UploadPurpose!
    contentType: String!
    sizeBytes: Int!
  }

  input PrivacySettingsInput {
    profileVisibility: ProfileVisibility
    showAge: Boolean
    showBirthday: Boolean
    showCity: Boolean
    showReceivedGifts: Boolean
    vibeAnswersVisibility: SectionVisibility
    loveDnaVisibility: SectionVisibility
    allowGiftsFrom: GiftPermission
    allowCompliments: Boolean
    streaksEnabled: Boolean
    readReceipts: Boolean
    showOnlineStatus: Boolean
    shareLoveDnaPublicly: Boolean
    analyticsConsent: Boolean
  }

  extend type Query {
    "True when the member has allowed approximate-location sharing (to the nearest kilometre or so, never shown to others)."
    locationSharing: Boolean!
    profile(id: ID!): Profile
    interests: [Interest!]!
    profilePromptCatalogue: [PromptTemplate!]!
    myVerification: [VerificationStatus!]!
  }

  extend type Mutation {
    "Saves the member's approximate location (rounded to about 1 km) so people nearby can find them sooner."
    setMyLocation(latitude: Float!, longitude: Float!): Boolean!
    "Forgets the saved approximate location."
    clearMyLocation: Boolean!
    completeOnboarding(input: OnboardingInput!): Viewer!
    updateProfile(input: UpdateProfileInput!): Profile!
    setIntentions(intentions: [Intention!]!, energyLevels: [Int!]!): Profile!
    setProfileLike(profileId: ID!, liked: Boolean!): Profile!
    setInterests(interestIds: [ID!]!): Profile!
    upsertPrompts(prompts: [PromptInput!]!): Profile!
    switchMode(mode: DiscoveryMode!): Viewer!
    createUpload(input: UploadRequestInput!): SignedUpload!
    uploadProfilePhoto(uploadToken: String!): Photo!
    removeProfilePhoto(photoId: ID!): Boolean!
    reorderProfilePhotos(photoIds: [ID!]!): [Photo!]!
    updateProfileVisibility(visibility: ProfileVisibility!): PrivacySettings!
    updateDatingPreferences(input: DiscoveryPreferencesInput!): DiscoveryPreferences!
    requestPhotoVerification: VerificationStatus!
    submitPhotoVerification(uploadToken: String!): VerificationStatus!
  }
`;

export const loveDnaTypeDefs = /* GraphQL */ `
  enum LoveDnaQuestionKind {
    SINGLE
    MULTI
    SCALE
  }

  enum LoveDnaArchetype {
    SOFT_ROMANTIC
    ADVENTURE_SOUL
    INTENTIONAL_LOVER
    SOCIAL_BUTTERFLY
    QUIET_DREAMER
    FREE_SPIRIT
    DEEP_CONVERSATIONALIST
  }

  type LoveDnaChoice {
    value: String!
    label: String!
  }

  type LoveDnaQuestion {
    id: ID!
    key: String!
    section: String!
    prompt: String!
    kind: LoveDnaQuestionKind!
    choices: [LoveDnaChoice!]!
    max: Int
    minLabel: String
    maxLabel: String
  }

  type LoveDnaAnswer {
    questionId: ID!
    value: String
    values: [String!]
    scale: Int
  }

  type LoveDnaDimension {
    key: String!
    label: String!
    score: Int!
  }

  type LoveDnaResult {
    archetype: LoveDnaArchetype!
    title: String!
    tagline: String!
    summary: String!
    dimensions: [LoveDnaDimension!]!
    loveLanguages: [String!]!
    communicationStyle: CommunicationStyle
    "Present only for your own result."
    shareUrl: String
    computedAt: DateTime!
  }

  type PublicLoveDnaCard {
    displayName: String!
    avatarSeed: String!
    result: LoveDnaResult!
  }

  input LoveDnaAnswerInput {
    questionId: ID!
    value: String
    values: [String!]
    scale: Int
  }

  extend type Query {
    loveDnaQuestions: [LoveDnaQuestion!]!
    myLoveDna: LoveDnaResult
    myLoveDnaAnswers: [LoveDnaAnswer!]!
    "Public share card (only when the owner enabled public sharing)."
    publicLoveDna(slug: String!): PublicLoveDnaCard
  }

  extend type Mutation {
    submitLoveDnaAnswers(answers: [LoveDnaAnswerInput!]!): [LoveDnaAnswer!]!
    calculateLoveDna: LoveDnaResult!
    updateLoveDnaPrivacy(visibility: SectionVisibility!, sharePublicly: Boolean!): PrivacySettings!
  }
`;

export const vibeTypeDefs = /* GraphQL */ `
  enum VibeChoice {
    A
    B
  }

  type VibeStats {
    totalAnswers: Int!
    percentA: Int!
    percentB: Int!
  }

  type VibeQuestion {
    id: ID!
    prompt: String!
    optionA: String!
    optionB: String!
    category: String!
    myChoice: VibeChoice
    "Aggregate split, revealed after you answer."
    stats: VibeStats
  }

  type VibeAnswer {
    question: VibeQuestion!
    choice: VibeChoice!
    answeredOn: Date!
  }

  type DailyVibeCheck {
    date: Date!
    questions: [VibeQuestion!]!
    completed: Boolean!
    streak: Streak
  }

  type VibeAnswerResult {
    question: VibeQuestion!
    streak: Streak
    "A small, transparent reward for reaching a streak milestone."
    reward: String
  }

  extend type Query {
    dailyVibeCheck: DailyVibeCheck!
  }

  extend type Mutation {
    answerVibeCheck(questionId: ID!, choice: VibeChoice!): VibeAnswerResult!
  }
`;
