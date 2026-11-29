export const accountTypeDefs = /* GraphQL */ `
  "The signed-in person. Private account details are only ever exposed here."
  type Viewer {
    id: ID!
    email: String!
    emailVerified: Boolean!
    phone: String
    phoneVerified: Boolean!
    role: UserRole!
    status: AccountStatus!
    statusReason: String
    suspendedUntil: DateTime
    isDemo: Boolean!
    onboardingCompleted: Boolean!
    deletionRequestedAt: DateTime
    profile: Profile
    privacy: PrivacySettings!
    preferences: [DiscoveryPreferences!]!
    subscription: SubscriptionStatus!
    profileCompletion: ProfileCompletion!
    referralCode: String
    createdAt: DateTime!
  }

  type ProfileCompletion {
    percent: Int!
    missing: [String!]!
  }

  type AppConfig {
    demoMode: Boolean!
    authProvider: String!
    storageProvider: String!
    aiConfigured: Boolean!
    paymentsConfigured: Boolean!
    emailConfigured: Boolean!
    smsConfigured: Boolean!
    "Demo credentials, only present in demo mode."
    demoAccounts: [DemoAccount!]!
  }

  type DemoAccount {
    label: String!
    email: String!
    password: String!
  }

  type AuthPayload {
    viewer: Viewer!
    "True when an email must be confirmed before signing in (Supabase Auth)."
    requiresEmailConfirmation: Boolean!
  }

  type VerificationDispatch {
    "Whether a message was actually delivered by an email/SMS provider."
    delivered: Boolean!
    deliveryConfigured: Boolean!
    channel: String!
    "Demo mode only: the link or code, shown on screen because no provider is configured."
    demoPreview: String
    message: String!
  }

  input RegisterInput {
    email: String!
    password: String!
    displayName: String!
    dateOfBirth: Date!
    referralCode: String
    acceptTerms: Boolean!
  }

  input LoginInput {
    email: String!
    password: String!
  }

  extend type Query {
    me: Viewer
    appConfig: AppConfig!
  }

  extend type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!
    "Demo mode only: sign in as the seeded demo member."
    demoLogin(account: String): AuthPayload!
    logout: Boolean!
    refreshSession: AuthPayload!
    requestEmailVerification: VerificationDispatch!
    verifyEmail(token: String!): Viewer!
    requestPhoneVerification(phone: String!): VerificationDispatch!
    verifyPhone(code: String!): Viewer!
    requestPasswordReset(email: String!): VerificationDispatch!
    resetPassword(token: String!, newPassword: String!): Boolean!
  }
`;
