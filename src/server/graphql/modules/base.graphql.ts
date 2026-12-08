export const baseTypeDefs = /* GraphQL */ `
  "ISO-8601 timestamp, e.g. 2026-11-23T09:30:00.000Z"
  scalar DateTime
  "Calendar date, YYYY-MM-DD"
  scalar Date

  type Query {
    "Liveness probe; also used by the PWA to detect connectivity."
    health: String!
  }

  type Mutation {
    _empty: Boolean
  }

  type Subscription {
    _empty: Boolean
  }

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  enum ConnectionMode {
    DATING
    FRIENDSHIP
  }

  enum DiscoveryMode {
    DATING
    FRIENDSHIP
    COMBINED
  }

  enum Intention {
    FRIENDSHIP
    ACTIVITY_PARTNER
    CASUAL
    SLOW_DATING
    SERIOUS
    UNCERTAIN
  }

  enum Gender {
    WOMAN
    MAN
    NON_BINARY
    OTHER
  }

  enum CommunicationStyle {
    TEXTER
    CALLER
    VOICE_NOTES
    IN_PERSON
    MIX
  }

  enum UserRole {
    USER
    MODERATOR
    ADMIN
  }

  enum AccountStatus {
    ACTIVE
    SUSPENDED
    BANNED
    DEACTIVATED
    PENDING_DELETION
  }

  enum ProfileVisibility {
    EVERYONE
    CONNECTIONS
    HIDDEN
  }

  enum SectionVisibility {
    EVERYONE
    CONNECTIONS
    NOBODY
  }

  enum GiftPermission {
    CONNECTIONS
    NOBODY
  }

  enum ModerationStatus {
    PENDING
    APPROVED
    REJECTED
  }

  enum ReportReason {
    SPAM
    SCAM
    HARASSMENT
    HATE
    NUDITY
    UNDERAGE
    IMPERSONATION
    VIOLENCE
    SELF_HARM
    OFFLINE_SAFETY
    OTHER
  }

  enum UploadPurpose {
    PROFILE_PHOTO
    VERIFICATION
    MESSAGE_MEDIA
    VOICE_INTRO
    ACTIVITY_IMAGE
    COVER_PHOTO
  }
`;
