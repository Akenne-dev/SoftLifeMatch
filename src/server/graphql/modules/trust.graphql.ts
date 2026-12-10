export const safetyTypeDefs = /* GraphQL */ `
  enum ReportTargetKind {
    USER
    MESSAGE
    ACTIVITY
    COMPLIMENT
    COMMUNITY
  }

  enum ReportStatus {
    OPEN
    IN_REVIEW
    ACTIONED
    DISMISSED
  }

  type Report {
    id: ID!
    targetKind: ReportTargetKind!
    targetId: ID!
    reason: ReportReason!
    status: ReportStatus!
    createdAt: DateTime!
  }

  type BlockedUser {
    userId: ID!
    displayName: String!
    avatarSeed: String!
    blockedAt: DateTime!
  }

  enum CheckinStatus {
    SCHEDULED
    SAFE
    MISSED
    CANCELLED
  }

  type SafetyCheckin {
    id: ID!
    label: String!
    checkInAt: DateTime!
    status: CheckinStatus!
    trustedContactName: String
    hasTrustedContactEmail: Boolean!
    confirmedAt: DateTime
    createdAt: DateTime!
  }

  type Compliment {
    id: ID!
    body: String!
    createdAt: DateTime!
  }

  input ReportUserInput {
    userId: ID!
    reason: ReportReason!
    details: String
  }

  input SafetyCheckinInput {
    label: String!
    checkInAt: DateTime!
    trustedContactName: String
    trustedContactEmail: String
    matchId: ID
    activityId: ID
  }

  extend type Query {
    "Everything SoftLifeMatch holds about you, as JSON, for you to download."
    myDataExport: String!
    blockedUsers: [BlockedUser!]!
    myReports: [Report!]!
    safetyCheckins: [SafetyCheckin!]!
    myCompliments: [Compliment!]!
    safetyTips: [String!]!
  }

  extend type Mutation {
    blockUser(userId: ID!): Boolean!
    unblockUser(userId: ID!): Boolean!
    reportUser(input: ReportUserInput!): Report!
    reportActivity(activityId: ID!, reason: ReportReason!, details: String): Report!
    reportMessage(messageId: ID!, reason: ReportReason!, details: String): Report!
    updatePrivacySettings(input: PrivacySettingsInput!): PrivacySettings!
    "Permanently deletes your account and everything in it. Type DELETE to confirm."
    deleteAccount(confirmation: String!): Boolean!
    scheduleSafetyCheckin(input: SafetyCheckinInput!): SafetyCheckin!
    confirmSafetyCheckin(id: ID!): SafetyCheckin!
    cancelSafetyCheckin(id: ID!): SafetyCheckin!
    sendCompliment(profileId: ID!, body: String!): Boolean!
    hideCompliment(id: ID!, report: Boolean = false): Boolean!
  }
`;

export const paymentTypeDefs = /* GraphQL */ `
  enum PlanCode {
    FREE
    PLUS
    PREMIUM
  }

  type SubscriptionPlan {
    id: ID!
    code: PlanCode!
    name: String!
    description: String!
    priceKobo: Int!
    priceLabel: String!
    interval: String!
    features: [String!]!
    purchasable: Boolean!
  }

  type SubscriptionStatus {
    plan: SubscriptionPlan!
    status: String!
    currentPeriodEnd: DateTime
    isPaid: Boolean!
  }

  type CheckoutSession {
    authorizationUrl: String!
    reference: String!
  }

  type Payment {
    id: ID!
    reference: String!
    amountKobo: Int!
    amountLabel: String!
    currency: String!
    status: String!
    planName: String
    createdAt: DateTime!
  }

  extend type Query {
    subscriptionPlans: [SubscriptionPlan!]!
    subscriptionStatus: SubscriptionStatus!
    paymentHistory: [Payment!]!
  }

  extend type Mutation {
    createCheckout(planCode: PlanCode!): CheckoutSession!
    "Checks with Paystack whether a payment went through when the member returns from checkout, and activates their plan if it did."
    verifyPayment(reference: String!): String!
  }
`;

export const doubleDateTypeDefs = /* GraphQL */ `
  type DoubleDateMember {
    profile: Profile
    status: String!
    isMe: Boolean!
  }

  type DoubleDateGroup {
    id: ID!
    name: String!
    bio: String
    city: String
    status: String!
    members: [DoubleDateMember!]!
    isMine: Boolean!
    likedByMyGroup: Boolean!
    createdAt: DateTime!
  }

  type DoubleDateMatch {
    id: ID!
    groups: [DoubleDateGroup!]!
    conversationId: ID
    createdAt: DateTime!
  }

  type DoubleDateLikeResult {
    matched: Boolean!
    match: DoubleDateMatch
  }

  input CreateDoubleDateGroupInput {
    name: String!
    bio: String
    friendId: ID!
  }

  extend type Query {
    myDoubleDateGroups: [DoubleDateGroup!]!
    discoverDoubleDateGroups: [DoubleDateGroup!]!
    doubleDateMatches: [DoubleDateMatch!]!
    "Friends you can invite (your friendship connections)."
    doubleDateFriendOptions: [Profile!]!
  }

  extend type Mutation {
    createDoubleDateGroup(input: CreateDoubleDateGroupInput!): DoubleDateGroup!
    respondToDoubleDateInvite(groupId: ID!, accept: Boolean!): DoubleDateGroup!
    likeDoubleDateGroup(fromGroupId: ID!, toGroupId: ID!): DoubleDateLikeResult!
    leaveDoubleDateGroup(groupId: ID!): Boolean!
  }
`;

export const adminTypeDefs = /* GraphQL */ `
  type AdminStats {
    totalUsers: Int!
    activeUsers7d: Int!
    newUsers7d: Int!
    photoVerifiedUsers: Int!
    pendingVerifications: Int!
    openReports: Int!
    openActivityReports: Int!
    suspendedUsers: Int!
    bannedUsers: Int!
    giftsSent7d: Int!
    activeSubscriptions: Int!
    matches7d: Int!
    messages7d: Int!
    signupsByDay: [DailyCount!]!
  }

  type DailyCount {
    date: Date!
    count: Int!
  }

  type AdminUserSummary {
    id: ID!
    displayName: String!
    "Masked for moderators; full for admins."
    email: String!
    role: UserRole!
    status: AccountStatus!
    statusReason: String
    photoVerified: Boolean!
    reportsAgainst: Int!
    createdAt: DateTime!
    lastActiveAt: DateTime
    photoStrikes: Int!
  }

  type AdminReport {
    id: ID!
    targetKind: ReportTargetKind!
    targetId: ID!
    reason: ReportReason!
    details: String
    status: ReportStatus!
    createdAt: DateTime!
    resolutionNote: String
    reporter: AdminUserSummary
    targetUser: AdminUserSummary
    "A short excerpt of the reported content."
    contentPreview: String
    priorReportsAgainstTarget: Int!
  }

  type AdminReportConnection {
    nodes: [AdminReport!]!
    pageInfo: PageInfo!
  }

  type AdminUserConnection {
    nodes: [AdminUserSummary!]!
    pageInfo: PageInfo!
  }

  type AuditLogEntry {
    id: ID!
    action: String!
    actor: AdminUserSummary
    targetType: String
    targetId: String
    metadata: String!
    createdAt: DateTime!
  }

  type AuditLogConnection {
    nodes: [AuditLogEntry!]!
    pageInfo: PageInfo!
  }

  type AdminVerification {
    id: ID!
    user: AdminUserSummary!
    kind: String!
    status: String!
    poseHint: String
    "True when the member is on a plan with priority verification review."
    priority: Boolean!
    evidenceUrl: String
    evidenceSeed: String
    "The member's own profile photos, to compare with the selfie."
    photoUrls: [String!]!
    createdAt: DateTime!
    reviewedAt: DateTime
  }

  type AdminGiftOverview {
    totalSent: Int!
    sent7d: Int!
    topGifts: [GiftShowcaseItem!]!
  }

  type AdminSubscriptionOverview {
    activeByPlan: [PlanCount!]!
    paymentsSucceeded30d: Int!
    revenueKobo30d: Int!
    paymentsConfigured: Boolean!
  }

  type PlanCount {
    plan: String!
    count: Int!
  }

  type AdminActivity {
    id: ID!
    title: String!
    description: String!
    city: String!
    status: String!
    startsAt: DateTime!
    participantCount: Int!
    host: AdminUserSummary
  }

  type AdminCommunity {
    id: ID!
    name: String!
    description: String!
    city: String
    memberCount: Int!
    createdAt: DateTime!
    creator: AdminUserSummary
  }

  type AdminPhoto {
    id: ID!
    url: String
    createdAt: DateTime!
    user: AdminUserSummary!
  }

  "One member's photos, kept together."
  type AdminAlbum {
    user: AdminUserSummary!
    strikes: Int!
    photos: [AdminPhoto!]!
  }

  enum PhotoRemovalCategory {
    SENSITIVE
    VIOLENCE
    FAKE_OR_STOLEN
    UNDERAGE
    HATE_OR_ABUSE
    SPAM_OR_ADS
    LOW_QUALITY
    OTHER
  }

  type PhotoRemovalResult {
    strikes: Int!
    strikeLimit: Int!
    banned: Boolean!
  }

  type AdminAttention {
    pendingVerifications: Int!
    openReports: Int!
  }

  type PhotoStrike {
    id: ID!
    label: String!
    note: String
    createdAt: DateTime!
  }

  type PhotoStrikes {
    count: Int!
    limit: Int!
    items: [PhotoStrike!]!
  }

  enum ReportDecision {
    DISMISS
    REMOVE_CONTENT
    WARN
    SUSPEND
    BAN
  }

  extend type Query {
    adminStats: AdminStats!
    moderationQueue(status: ReportStatus = OPEN, first: Int = 20, after: String): AdminReportConnection!
    adminUsers(search: String, status: AccountStatus, first: Int = 25, after: String): AdminUserConnection!
    auditLogs(first: Int = 30, after: String): AuditLogConnection!
    verificationQueue: [AdminVerification!]!
    "Members who currently have the verified badge, newest first."
    verifiedMembers: [AdminVerification!]!
    adminGiftOverview: AdminGiftOverview!
    adminSubscriptionOverview: AdminSubscriptionOverview!
    "Newest first."
    adminActivities: [AdminActivity!]!
    adminCommunities: [AdminCommunity!]!
    adminPhotos: [AdminPhoto!]!
    "Photos grouped by member, most recent upload first."
    adminPhotoAlbums: [AdminAlbum!]!
    "What needs a moderator's attention right now."
    adminAttention: AdminAttention!
    myPhotoStrikes: PhotoStrikes!
  }

  extend type Mutation {
    reviewReport(reportId: ID!, decision: ReportDecision!, note: String!, suspendDays: Int): AdminReport!
    suspendUser(userId: ID!, days: Int!, reason: String!): AdminUserSummary!
    banUser(userId: ID!, reason: String!): AdminUserSummary!
    restoreUser(userId: ID!, reason: String!): AdminUserSummary!
    reviewVerification(recordId: ID!, approve: Boolean!, note: String!): AdminVerification!
    setUserRole(userId: ID!, role: UserRole!, reason: String!): AdminUserSummary!
    adminRemoveActivity(activityId: ID!, reason: String!): Boolean!
    adminDeleteCommunity(communityId: ID!, reason: String!): Boolean!
    adminRemovePhoto(photoId: ID!, category: PhotoRemovalCategory!, note: String, countsAsStrike: Boolean!): PhotoRemovalResult!
    "Admins only. Permanently deletes a member's account."
    adminDeleteUser(userId: ID!, reason: String!): Boolean!
    "Admins only. Sends a notification to every active member and returns how many received it."
    adminSendAnnouncement(title: String!, body: String!): Int!
  }
`;
