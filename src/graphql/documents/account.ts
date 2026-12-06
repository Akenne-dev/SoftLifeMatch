import { graphql } from "../generated";

export const AppShellQuery = graphql(`
  query AppShell {
    me {
      ...ViewerFields
    }
    appConfig {
      authProvider
      aiConfigured
      paymentsConfigured
      emailConfigured
      smsConfigured
      googleConfigured
    }
    unreadCounts {
      activityRequests
      notifications
      messages
      likes
    }
  }
`);

export const AppConfigQuery = graphql(`
  query AppConfig {
    appConfig {
      authProvider
      emailConfigured
      googleConfigured
    }
  }
`);

export const PendingGoogleSignupQuery = graphql(`
  query PendingGoogleSignup {
    pendingGoogleSignup {
      email
      name
    }
  }
`);

export const CompleteGoogleSignupMutation = graphql(`
  mutation CompleteGoogleSignup($input: GoogleSignupInput!) {
    completeGoogleSignup(input: $input) {
      viewer {
        id
      }
    }
  }
`);

export const RegisterMutation = graphql(`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      requiresEmailConfirmation
      viewer {
        id
        onboardingCompleted
      }
    }
  }
`);

export const LoginMutation = graphql(`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      viewer {
        id
        onboardingCompleted
        role
      }
    }
  }
`);

export const LogoutMutation = graphql(`
  mutation Logout {
    logout
  }
`);

export const RequestPasswordResetMutation = graphql(`
  mutation RequestPasswordReset($email: String!) {
    requestPasswordReset(email: $email) {
      delivered
      deliveryConfigured
      message
    }
  }
`);

export const ResetPasswordMutation = graphql(`
  mutation ResetPassword($token: String!, $newPassword: String!) {
    resetPassword(token: $token, newPassword: $newPassword)
  }
`);

export const VerifyEmailMutation = graphql(`
  mutation VerifyEmail($token: String!) {
    verifyEmail(token: $token) {
      id
      emailVerified
    }
  }
`);

export const RequestEmailVerificationMutation = graphql(`
  mutation RequestEmailVerification {
    requestEmailVerification {
      delivered
      deliveryConfigured
      message
    }
  }
`);

export const RequestPhoneVerificationMutation = graphql(`
  mutation RequestPhoneVerification($phone: String!) {
    requestPhoneVerification(phone: $phone) {
      delivered
      deliveryConfigured
      message
    }
  }
`);

export const VerifyPhoneMutation = graphql(`
  mutation VerifyPhone($code: String!) {
    verifyPhone(code: $code) {
      id
      phone
      phoneVerified
    }
  }
`);

export const OnboardingQuery = graphql(`
  query Onboarding {
    me {
      ...ViewerFields
      profile {
        id
        displayName
        city
        gender
        bio
      }
    }
    interests {
      id
      slug
      name
      category
      icon
    }
    profilePromptCatalogue {
      key
      prompt
    }
  }
`);

export const CompleteOnboardingMutation = graphql(`
  mutation CompleteOnboarding($input: OnboardingInput!) {
    completeOnboarding(input: $input) {
      id
      onboardingCompleted
    }
  }
`);

export const SwitchModeMutation = graphql(`
  mutation SwitchMode($mode: DiscoveryMode!) {
    switchMode(mode: $mode) {
      id
      profile {
        id
        currentMode
        datingEnabled
        friendshipEnabled
      }
    }
  }
`);

export const HomeQuery = graphql(`
  query Home {
    me {
      id
      emailVerified
      profileCompletion {
        percent
        missing
      }
      profile {
        id
        displayName
        currentMode
        intentions
        isPhotoVerified
        avatarSeed
        mood
        photos {
          id
          url
        }
      }
    }
    mySoftCash {
      balance
      title
    }
    dailyVibeCheck {
      date
      completed
      questions {
        id
        prompt
        optionA
        optionB
        myChoice
        stats {
          percentA
          percentB
          totalAnswers
        }
      }
      streak {
        currentCount
        activeToday
      }
    }
    dailyConnection {
      ...DiscoveryCardFields
    }
    discoverActivities(first: 4) {
      ...ActivityCardFields
    }
    myActivities {
      ...ActivityCardFields
    }
    myMatches(first: 8) {
      nodes {
        id
        mode
        createdAt
        unreadCount
        conversationId
        otherProfile {
          ...ProfileCardFields
        }
        journey {
          stage
          stageKey
          hiddenByMe
        }
      }
    }
    myGiftInventory {
      canClaimWeekly
      weeklyAllowanceTotal
    }
    giftHistory(direction: RECEIVED, first: 3) {
      nodes {
        id
        message
        createdAt
        gift {
          id
          name
          icon
          tone
        }
        counterpart {
          id
          displayName
          isPhotoVerified
          avatarSeed
          photos {
            id
            url
          }
        }
      }
    }
    unreadCounts {
      activityRequests
      messages
      likes
      notifications
    }
  }
`);

export const NotificationsQuery = graphql(`
  query Notifications($after: String) {
    notifications(first: 30, after: $after) {
      nodes {
        ...NotificationFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const MarkNotificationReadMutation = graphql(`
  mutation MarkNotificationRead($id: ID) {
    markNotificationRead(id: $id)
  }
`);

export const NotificationReceivedSubscription = graphql(`
  subscription NotificationReceived {
    notificationReceived {
      ...NotificationFields
    }
  }
`);

export const UnreadCountsQuery = graphql(`
  query UnreadCounts {
    unreadCounts {
      activityRequests
      notifications
      messages
      likes
    }
  }
`);
