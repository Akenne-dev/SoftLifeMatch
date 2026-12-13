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
    onboardingCompleted: Boolean!
    deletionRequestedAt: DateTime
    profile: Profile
    privacy: PrivacySettings!
    preferences: [DiscoveryPreferences!]!
    subscription: SubscriptionStatus!
    profileCompletion: ProfileCompletion!
    referralCode: String
    "Whether notifications are also sent to the member's email."
    emailNotifications: Boolean!
    createdAt: DateTime!
  }

  type ProfileCompletion {
    percent: Int!
    missing: [String!]!
  }

  type AppConfig {
    authProvider: String!
    storageProvider: String!
    aiConfigured: Boolean!
    paymentsConfigured: Boolean!
    emailConfigured: Boolean!
    smsConfigured: Boolean!
    "Whether 'Continue with Google' is available."
    googleConfigured: Boolean!
  }

  "A Google account that still needs a date of birth before it becomes a SoftLifeMatch account."
  type PendingGoogleSignup {
    email: String!
    name: String!
  }

  input GoogleSignupInput {
    displayName: String!
    dateOfBirth: Date!
    referralCode: String
    acceptTerms: Boolean!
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
    "The six-digit code from the authenticator app (or a recovery code), when two-factor sign-in is on."
    twoFactorCode: String
  }

  type TwoFactorStatus {
    enabled: Boolean!
    recoveryCodesLeft: Int!
  }

  type TwoFactorSetup {
    "The key to type into an authenticator app if the picture can't be scanned."
    secret: String!
    otpauthUrl: String!
    "A QR picture (SVG) holding the key."
    qrSvg: String!
  }

  extend type Query {
    twoFactorStatus: TwoFactorStatus!
    me: Viewer
    appConfig: AppConfig!
    pendingGoogleSignup: PendingGoogleSignup
  }

  extend type Mutation {
    "Starts setting up two-factor sign-in. Nothing changes until the first code is confirmed."
    startTwoFactorSetup: TwoFactorSetup!
    "Confirms the first code and turns two-factor sign-in on. Returns one-time recovery codes, shown once."
    confirmTwoFactorSetup(code: String!): [String!]!
    "Turns two-factor sign-in off. Needs a current code."
    disableTwoFactor(code: String!): Boolean!
    "Makes a fresh set of recovery codes. Needs a current code."
    regenerateRecoveryCodes(code: String!): [String!]!
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!
    completeGoogleSignup(input: GoogleSignupInput!): AuthPayload!
    logout: Boolean!
    refreshSession: AuthPayload!
    requestEmailVerification: VerificationDispatch!
    setEmailNotifications(enabled: Boolean!): Boolean!
    verifyEmail(token: String!): Viewer!
    requestPhoneVerification(phone: String!): VerificationDispatch!
    verifyPhone(code: String!): Viewer!
    requestPasswordReset(email: String!): VerificationDispatch!
    resetPassword(token: String!, newPassword: String!): Boolean!
  }
`;
