import { graphql } from "../generated";

export const SettingsQuery = graphql(`
  query Settings {
    me {
      ...ViewerFields
      emailNotifications
      privacy {
        profileVisibility
        showAge
        showCity
        vibeAnswersVisibility
        loveDnaVisibility
        allowGiftsFrom
        allowCompliments
        streaksEnabled
        readReceipts
        showOnlineStatus
        shareLoveDnaPublicly
        analyticsConsent
      }
      preferences {
        mode
        discoverable
        minAge
        maxAge
        genders
        maxDistanceKm
        sameCountryOnly
        acceptableIntentions
      }
      profile {
        id
        intentions
        energyLevels
        datingEnabled
        friendshipEnabled
      }
    }
    blockedUsers {
      userId
      displayName
      avatarSeed
      blockedAt
    }
    myReports {
      id
      targetKind
      reason
      status
      createdAt
    }
    safetyCheckins {
      id
      label
      checkInAt
      status
      trustedContactName
      hasTrustedContactEmail
      confirmedAt
    }
    myVerification {
      status
      selfieSubmitted
      poseHint
      reviewNote
      createdAt
    }
    safetyTips
  }
`);

export const SetEmailNotificationsMutation = graphql(`
  mutation SetEmailNotifications($enabled: Boolean!) {
    setEmailNotifications(enabled: $enabled)
  }
`);

export const UpdatePrivacyMutation = graphql(`
  mutation UpdatePrivacy($input: PrivacySettingsInput!) {
    updatePrivacySettings(input: $input) {
      profileVisibility
      showAge
      showCity
      vibeAnswersVisibility
      loveDnaVisibility
      allowGiftsFrom
      allowCompliments
      streaksEnabled
      readReceipts
      showOnlineStatus
      shareLoveDnaPublicly
      analyticsConsent
    }
  }
`);

export const UpdatePreferencesMutation = graphql(`
  mutation UpdatePreferences($input: DiscoveryPreferencesInput!) {
    updateDatingPreferences(input: $input) {
      mode
      discoverable
      minAge
      maxAge
      genders
      maxDistanceKm
      sameCountryOnly
      acceptableIntentions
    }
  }
`);

export const BlockUserMutation = graphql(`
  mutation BlockUser($userId: ID!) {
    blockUser(userId: $userId)
  }
`);

export const UnblockUserMutation = graphql(`
  mutation UnblockUser($userId: ID!) {
    unblockUser(userId: $userId)
  }
`);

export const ReportUserMutation = graphql(`
  mutation ReportUser($input: ReportUserInput!) {
    reportUser(input: $input) {
      id
      status
    }
  }
`);

export const ReportActivityMutation = graphql(`
  mutation ReportActivity($activityId: ID!, $reason: ReportReason!, $details: String) {
    reportActivity(activityId: $activityId, reason: $reason, details: $details) {
      id
    }
  }
`);

export const ReportMessageMutation = graphql(`
  mutation ReportMessage($messageId: ID!, $reason: ReportReason!, $details: String) {
    reportMessage(messageId: $messageId, reason: $reason, details: $details) {
      id
    }
  }
`);

export const DeleteAccountMutation = graphql(`
  mutation DeleteAccount($confirmation: String!) {
    deleteAccount(confirmation: $confirmation)
  }
`);

export const ScheduleCheckinMutation = graphql(`
  mutation ScheduleCheckin($input: SafetyCheckinInput!) {
    scheduleSafetyCheckin(input: $input) {
      id
    }
  }
`);

export const ConfirmCheckinMutation = graphql(`
  mutation ConfirmCheckin($id: ID!) {
    confirmSafetyCheckin(id: $id) {
      id
      status
    }
  }
`);

export const CancelCheckinMutation = graphql(`
  mutation CancelCheckin($id: ID!) {
    cancelSafetyCheckin(id: $id) {
      id
      status
    }
  }
`);

export const RequestPhotoVerificationMutation = graphql(`
  mutation RequestPhotoVerification {
    requestPhotoVerification {
      status
      poseHint
    }
  }
`);

export const SubmitPhotoVerificationMutation = graphql(`
  mutation SubmitPhotoVerification($uploadToken: String!) {
    submitPhotoVerification(uploadToken: $uploadToken) {
      status
      poseHint
    }
  }
`);

export const AdminDashboardQuery = graphql(`
  query AdminDashboard {
    me {
      id
      role
    }
    adminStats {
      totalUsers
      activeUsers7d
      newUsers7d
      photoVerifiedUsers
      pendingVerifications
      openReports
      openActivityReports
      suspendedUsers
      bannedUsers
      giftsSent7d
      activeSubscriptions
      matches7d
      messages7d
      signupsByDay {
        date
        count
      }
    }
  }
`);

export const AdminFinanceQuery = graphql(`
  query AdminFinance {
    adminGiftOverview {
      totalSent
      sent7d
      topGifts {
        count
        gift {
          id
          name
          icon
          tone
        }
      }
    }
    adminSubscriptionOverview {
      paymentsConfigured
      paymentsSucceeded30d
      revenueKobo30d
      activeByPlan {
        plan
        count
      }
    }
  }
`);

export const AdminUserFields = graphql(`
  fragment AdminUserFields on AdminUserSummary {
    id
    displayName
    email
    role
    status
    statusReason
    photoVerified
    reportsAgainst
    createdAt
    lastActiveAt
    photoStrikes
  }
`);

export const ModerationQueueQuery = graphql(`
  query ModerationQueue($status: ReportStatus, $after: String) {
    moderationQueue(status: $status, first: 20, after: $after) {
      nodes {
        id
        targetKind
        targetId
        reason
        details
        status
        createdAt
        resolutionNote
        contentPreview
        priorReportsAgainstTarget
        reporter {
          ...AdminUserFields
        }
        targetUser {
          ...AdminUserFields
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const ReviewReportMutation = graphql(`
  mutation ReviewReport($reportId: ID!, $decision: ReportDecision!, $note: String!, $suspendDays: Int) {
    reviewReport(reportId: $reportId, decision: $decision, note: $note, suspendDays: $suspendDays) {
      id
      status
    }
  }
`);

export const AdminUsersQuery = graphql(`
  query AdminUsers($search: String, $status: AccountStatus, $after: String) {
    me {
      id
      role
    }
    adminUsers(search: $search, status: $status, first: 25, after: $after) {
      nodes {
        ...AdminUserFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const SuspendUserMutation = graphql(`
  mutation SuspendUser($userId: ID!, $days: Int!, $reason: String!) {
    suspendUser(userId: $userId, days: $days, reason: $reason) {
      ...AdminUserFields
    }
  }
`);

export const BanUserMutation = graphql(`
  mutation BanUser($userId: ID!, $reason: String!) {
    banUser(userId: $userId, reason: $reason) {
      ...AdminUserFields
    }
  }
`);

export const RestoreUserMutation = graphql(`
  mutation RestoreUser($userId: ID!, $reason: String!) {
    restoreUser(userId: $userId, reason: $reason) {
      ...AdminUserFields
    }
  }
`);

export const SetUserRoleMutation = graphql(`
  mutation SetUserRole($userId: ID!, $role: UserRole!, $reason: String!) {
    setUserRole(userId: $userId, role: $role, reason: $reason) {
      ...AdminUserFields
    }
  }
`);

export const VerificationQueueQuery = graphql(`
  query VerificationQueue {
    verificationQueue {
      id
      kind
      status
      priority
      poseHint
      evidenceUrl
      evidenceSeed
      createdAt
      user {
        ...AdminUserFields
      }
    }
  }
`);

export const ReviewVerificationMutation = graphql(`
  mutation ReviewVerification($recordId: ID!, $approve: Boolean!, $note: String!) {
    reviewVerification(recordId: $recordId, approve: $approve, note: $note) {
      id
      status
    }
  }
`);

export const AuditLogsQuery = graphql(`
  query AuditLogs($after: String) {
    auditLogs(first: 40, after: $after) {
      nodes {
        id
        action
        targetType
        targetId
        metadata
        createdAt
        actor {
          id
          displayName
          role
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const AdminContentQuery = graphql(`
  query AdminContent {
    adminActivities {
      id
      title
      description
      city
      status
      startsAt
      participantCount
      host {
        ...AdminUserFields
      }
    }
    adminCommunities {
      id
      name
      description
      city
      memberCount
      createdAt
      creator {
        ...AdminUserFields
      }
    }
    adminPhotoAlbums {
      user {
        ...AdminUserFields
      }
      strikes
      photos {
        id
        url
        createdAt
      }
    }
  }
`);

export const AdminAttentionQuery = graphql(`
  query AdminAttention {
    adminAttention {
      pendingVerifications
      openReports
    }
  }
`);

export const MyPhotoStrikesQuery = graphql(`
  query MyPhotoStrikes {
    myPhotoStrikes {
      count
      limit
      items {
        id
        label
        note
        createdAt
      }
    }
  }
`);

export const AdminRemoveActivityMutation = graphql(`
  mutation AdminRemoveActivity($activityId: ID!, $reason: String!) {
    adminRemoveActivity(activityId: $activityId, reason: $reason)
  }
`);

export const AdminDeleteCommunityMutation = graphql(`
  mutation AdminDeleteCommunity($communityId: ID!, $reason: String!) {
    adminDeleteCommunity(communityId: $communityId, reason: $reason)
  }
`);

export const AdminRemovePhotoMutation = graphql(`
  mutation AdminRemovePhoto($photoId: ID!, $category: PhotoRemovalCategory!, $note: String, $countsAsStrike: Boolean!) {
    adminRemovePhoto(photoId: $photoId, category: $category, note: $note, countsAsStrike: $countsAsStrike) {
      strikes
      strikeLimit
      banned
    }
  }
`);

export const AdminDeleteUserMutation = graphql(`
  mutation AdminDeleteUser($userId: ID!, $reason: String!) {
    adminDeleteUser(userId: $userId, reason: $reason)
  }
`);

export const AdminSendAnnouncementMutation = graphql(`
  mutation AdminSendAnnouncement($title: String!, $body: String!) {
    adminSendAnnouncement(title: $title, body: $body)
  }
`);

export const MyDataExportQuery = graphql(`
  query MyDataExport {
    myDataExport
  }
`);
