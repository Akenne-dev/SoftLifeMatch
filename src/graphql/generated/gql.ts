/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  query AppShell {\n    me {\n      ...ViewerFields\n    }\n    appConfig {\n      authProvider\n      aiConfigured\n      paymentsConfigured\n      emailConfigured\n      smsConfigured\n      googleConfigured\n    }\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n": typeof types.AppShellDocument,
    "\n  query AppConfig {\n    appConfig {\n      authProvider\n      emailConfigured\n      googleConfigured\n    }\n  }\n": typeof types.AppConfigDocument,
    "\n  query PendingGoogleSignup {\n    pendingGoogleSignup {\n      email\n      name\n    }\n  }\n": typeof types.PendingGoogleSignupDocument,
    "\n  mutation CompleteGoogleSignup($input: GoogleSignupInput!) {\n    completeGoogleSignup(input: $input) {\n      viewer {\n        id\n      }\n    }\n  }\n": typeof types.CompleteGoogleSignupDocument,
    "\n  mutation Register($input: RegisterInput!) {\n    register(input: $input) {\n      requiresEmailConfirmation\n      viewer {\n        id\n        onboardingCompleted\n      }\n    }\n  }\n": typeof types.RegisterDocument,
    "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      viewer {\n        id\n        onboardingCompleted\n        role\n      }\n    }\n  }\n": typeof types.LoginDocument,
    "\n  mutation Logout {\n    logout\n  }\n": typeof types.LogoutDocument,
    "\n  mutation RequestPasswordReset($email: String!) {\n    requestPasswordReset(email: $email) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": typeof types.RequestPasswordResetDocument,
    "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n": typeof types.ResetPasswordDocument,
    "\n  mutation VerifyEmail($token: String!) {\n    verifyEmail(token: $token) {\n      id\n      emailVerified\n    }\n  }\n": typeof types.VerifyEmailDocument,
    "\n  mutation RequestEmailVerification {\n    requestEmailVerification {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": typeof types.RequestEmailVerificationDocument,
    "\n  mutation RequestPhoneVerification($phone: String!) {\n    requestPhoneVerification(phone: $phone) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": typeof types.RequestPhoneVerificationDocument,
    "\n  mutation VerifyPhone($code: String!) {\n    verifyPhone(code: $code) {\n      id\n      phone\n      phoneVerified\n    }\n  }\n": typeof types.VerifyPhoneDocument,
    "\n  query Onboarding {\n    me {\n      ...ViewerFields\n      profile {\n        id\n        displayName\n        city\n        gender\n        bio\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n  }\n": typeof types.OnboardingDocument,
    "\n  mutation CompleteOnboarding($input: OnboardingInput!) {\n    completeOnboarding(input: $input) {\n      id\n      onboardingCompleted\n    }\n  }\n": typeof types.CompleteOnboardingDocument,
    "\n  mutation SwitchMode($mode: DiscoveryMode!) {\n    switchMode(mode: $mode) {\n      id\n      profile {\n        id\n        currentMode\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n  }\n": typeof types.SwitchModeDocument,
    "\n  query Home {\n    me {\n      id\n      emailVerified\n      profileCompletion {\n        percent\n        missing\n      }\n      profile {\n        id\n        displayName\n        currentMode\n        intentions\n        isPhotoVerified\n        avatarSeed\n        mood\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCash {\n      balance\n      title\n    }\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        myChoice\n        stats {\n          percentA\n          percentB\n          totalAnswers\n        }\n      }\n      streak {\n        currentCount\n        activeToday\n      }\n    }\n    dailyConnection {\n      ...DiscoveryCardFields\n    }\n    discoverActivities(first: 4) {\n      ...ActivityCardFields\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    myMatches(first: 8) {\n      nodes {\n        id\n        mode\n        createdAt\n        unreadCount\n        conversationId\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n        }\n      }\n    }\n    myGiftInventory {\n      canClaimWeekly\n      weeklyAllowanceTotal\n    }\n    giftHistory(direction: RECEIVED, first: 3) {\n      nodes {\n        id\n        message\n        createdAt\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    unreadCounts {\n      activityRequests\n      messages\n      likes\n      notifications\n    }\n  }\n": typeof types.HomeDocument,
    "\n  query Notifications($after: String) {\n    notifications(first: 30, after: $after) {\n      nodes {\n        ...NotificationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.NotificationsDocument,
    "\n  mutation MarkNotificationRead($id: ID) {\n    markNotificationRead(id: $id)\n  }\n": typeof types.MarkNotificationReadDocument,
    "\n  subscription NotificationReceived {\n    notificationReceived {\n      ...NotificationFields\n    }\n  }\n": typeof types.NotificationReceivedDocument,
    "\n  query UnreadCounts {\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n": typeof types.UnreadCountsDocument,
    "\n  query Discover($mode: DiscoveryMode, $limit: Int, $filters: DiscoveryFilters) {\n    discoverProfiles(mode: $mode, limit: $limit, filters: $filters) {\n      mode\n      poolExhausted\n      notice\n      cards {\n        ...DiscoveryCardFields\n      }\n    }\n  }\n": typeof types.DiscoverDocument,
    "\n  mutation SendLike($input: SendLikeInput!) {\n    sendLike(input: $input) {\n      isNewMatch\n      like {\n        id\n        mode\n      }\n      match {\n        id\n        mode\n        conversationId\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n": typeof types.SendLikeDocument,
    "\n  mutation PassProfile($profileId: ID!, $mode: ConnectionMode!) {\n    passProfile(profileId: $profileId, mode: $mode)\n  }\n": typeof types.PassProfileDocument,
    "\n  mutation UndoLike($profileId: ID!, $mode: ConnectionMode!) {\n    undoLike(profileId: $profileId, mode: $mode)\n  }\n": typeof types.UndoLikeDocument,
    "\n  query Compatibility($profileId: ID!, $mode: ConnectionMode) {\n    compatibilityExplanation(profileId: $profileId, mode: $mode) {\n      mode\n      intentionCompatible\n      intentionAlignment\n      highlights\n      differences\n      disclaimer\n      sharedInterests {\n        id\n        name\n        icon\n      }\n    }\n  }\n": typeof types.CompatibilityDocument,
    "\n  query Profile($id: ID!) {\n    profile(id: $id) {\n      ...ProfileFullFields\n      vibeAnswers(limit: 6) {\n        choice\n        answeredOn\n        question {\n          id\n          prompt\n          optionA\n          optionB\n          myChoice\n        }\n      }\n    }\n  }\n": typeof types.ProfileDocument,
    "\n  query Matches {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        source\n        createdAt\n        unreadCount\n        conversationId\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n        }\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n          relationshipStatus\n        }\n      }\n    }\n    received: myLikes(direction: RECEIVED, first: 50) {\n      nodes {\n        id\n        mode\n        comment\n        createdAt\n        profile {\n          ...ProfileCardFields\n          bio\n        }\n      }\n    }\n    sent: myLikes(direction: SENT, first: 50) {\n      nodes {\n        id\n        mode\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n": typeof types.MatchesDocument,
    "\n  query MatchDetail($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      source\n      createdAt\n      endedAt\n      conversationId\n      otherProfile {\n        ...ProfileFullFields\n      }\n      journey {\n        ...JourneyFields\n      }\n    }\n    challengeRuns(matchId: $id) {\n      ...ChallengeRunFields\n    }\n    challenges {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n    }\n  }\n": typeof types.MatchDetailDocument,
    "\n  mutation Unmatch($matchId: ID!, $reason: String) {\n    unmatch(matchId: $matchId, reason: $reason)\n  }\n": typeof types.UnmatchDocument,
    "\n  mutation ConfirmMilestone($matchId: ID!, $key: MutualMilestoneKey!, $confirmed: Boolean!) {\n    confirmMilestone(matchId: $matchId, key: $key, confirmed: $confirmed) {\n      ...JourneyFields\n    }\n  }\n": typeof types.ConfirmMilestoneDocument,
    "\n  mutation UpdateRelationshipStatus($matchId: ID!, $status: RelationshipStatus!) {\n    updateRelationshipStatus(matchId: $matchId, status: $status) {\n      ...JourneyFields\n    }\n  }\n": typeof types.UpdateRelationshipStatusDocument,
    "\n  mutation RespondToRelationshipStatus($matchId: ID!, $accept: Boolean!) {\n    respondToRelationshipStatus(matchId: $matchId, accept: $accept) {\n      ...JourneyFields\n    }\n  }\n": typeof types.RespondToRelationshipStatusDocument,
    "\n  mutation UpdateConnectionProgress($matchId: ID!, $input: JourneySettingsInput!) {\n    updateConnectionProgress(matchId: $matchId, input: $input) {\n      ...JourneyFields\n    }\n  }\n": typeof types.UpdateConnectionProgressDocument,
    "\n  mutation StartChallenge($challengeId: ID!, $matchId: ID!) {\n    startChallenge(challengeId: $challengeId, matchId: $matchId) {\n      ...ChallengeRunFields\n    }\n  }\n": typeof types.StartChallengeDocument,
    "\n  mutation CompleteChallenge($runId: ID!, $answers: [ChallengeAnswerInput!]!) {\n    completeChallenge(runId: $runId, answers: $answers) {\n      ...ChallengeRunFields\n    }\n  }\n": typeof types.CompleteChallengeDocument,
    "\n  query Conversations {\n    conversations(first: 50) {\n      nodes {\n        id\n        kind\n        title\n        unreadCount\n        closed\n        matchMode\n        imageUrl\n        updatedAt\n        otherProfile {\n          ...ProfileCardFields\n        }\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n          deleted\n        }\n      }\n    }\n  }\n": typeof types.ConversationsDocument,
    "\n  query Conversation($id: ID!, $before: String) {\n    conversation(id: $id) {\n      id\n      kind\n      title\n      closed\n      canSend\n      matchId\n      matchMode\n      activityId\n      hostId\n      slowReveal\n      revealProgress\n      twoTruths {\n        ...TwoTruthsFields\n      }\n      otherProfile {\n        ...ProfileCardFields\n      }\n      members {\n        userId\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    messages(conversationId: $id, first: 40, before: $before) {\n      nodes {\n        ...MessageFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.ConversationDocument,
    "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...MessageFields\n    }\n  }\n": typeof types.SendMessageDocument,
    "\n  mutation MarkRead($conversationId: ID!) {\n    markMessageRead(conversationId: $conversationId)\n  }\n": typeof types.MarkReadDocument,
    "\n  mutation DeleteMessage($messageId: ID!) {\n    deleteMessage(messageId: $messageId)\n  }\n": typeof types.DeleteMessageDocument,
    "\n  mutation SetTyping($conversationId: ID!, $typing: Boolean!) {\n    setTyping(conversationId: $conversationId, typing: $typing)\n  }\n": typeof types.SetTypingDocument,
    "\n  subscription MessageReceived($conversationId: ID) {\n    messageReceived(conversationId: $conversationId) {\n      ...MessageFields\n    }\n  }\n": typeof types.MessageReceivedDocument,
    "\n  subscription TypingStatus($conversationId: ID!) {\n    typingStatus(conversationId: $conversationId) {\n      typing\n      profile {\n        id\n        displayName\n      }\n    }\n  }\n": typeof types.TypingStatusDocument,
    "\n  query Activities($filter: ActivityFilter, $after: String) {\n    activityCategories {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    activities(filter: $filter, first: 18, after: $after) {\n      nodes {\n        ...ActivityCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    discoverCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      isMember\n      isMine\n      conversationId\n      creator {\n        id\n        displayName\n      }\n      category {\n        icon\n        tone\n      }\n    }\n  }\n": typeof types.ActivitiesDocument,
    "\n  query ActivityDetail($id: ID!) {\n    activity(id: $id) {\n      ...ActivityCardFields\n      description\n      conversationId\n      safetyTips\n      cancelReason\n      participants {\n        ...ProfileCardFields\n      }\n      pendingRequests {\n        id\n        message\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n": typeof types.ActivityDetailDocument,
    "\n  query ActivityCategories {\n    activityCategories {\n      id\n      name\n      icon\n      tone\n    }\n    me {\n      id\n      profile {\n        id\n        city\n        countryCode\n        datingEnabled\n      }\n    }\n  }\n": typeof types.ActivityCategoriesDocument,
    "\n  mutation CreateActivity($input: ActivityInput!) {\n    createActivity(input: $input) {\n      id\n    }\n  }\n": typeof types.CreateActivityDocument,
    "\n  mutation UpdateActivity($id: ID!, $input: ActivityInput!) {\n    updateActivity(id: $id, input: $input) {\n      id\n    }\n  }\n": typeof types.UpdateActivityDocument,
    "\n  mutation SetAnniversary($matchId: ID!, $date: Date) {\n    setAnniversary(matchId: $matchId, date: $date) {\n      ...JourneyFields\n    }\n  }\n": typeof types.SetAnniversaryDocument,
    "\n  mutation RequestToJoin($activityId: ID!, $message: String) {\n    requestToJoinActivity(activityId: $activityId, message: $message) {\n      id\n      myRequestStatus\n    }\n  }\n": typeof types.RequestToJoinDocument,
    "\n  mutation WithdrawRequest($activityId: ID!) {\n    withdrawActivityRequest(activityId: $activityId) {\n      id\n      myRequestStatus\n    }\n  }\n": typeof types.WithdrawRequestDocument,
    "\n  mutation ApproveRequest($requestId: ID!) {\n    approveActivityRequest(requestId: $requestId) {\n      id\n      participantCount\n      spotsLeft\n      status\n    }\n  }\n": typeof types.ApproveRequestDocument,
    "\n  mutation DeclineRequest($requestId: ID!) {\n    declineActivityRequest(requestId: $requestId) {\n      id\n    }\n  }\n": typeof types.DeclineRequestDocument,
    "\n  mutation LeaveActivity($activityId: ID!) {\n    leaveActivity(activityId: $activityId) {\n      id\n      isParticipant\n    }\n  }\n": typeof types.LeaveActivityDocument,
    "\n  mutation CancelActivity($activityId: ID!, $reason: String!) {\n    cancelActivity(activityId: $activityId, reason: $reason) {\n      id\n      status\n    }\n  }\n": typeof types.CancelActivityDocument,
    "\n  mutation CreateCommunity($input: CommunityInput!) {\n    createCommunity(input: $input) {\n      id\n      name\n      conversationId\n    }\n  }\n": typeof types.CreateCommunityDocument,
    "\n  mutation DeleteCommunity($communityId: ID!) {\n    deleteCommunity(communityId: $communityId)\n  }\n": typeof types.DeleteCommunityDocument,
    "\n  mutation ReportCommunity($communityId: ID!, $reason: ReportReason!, $details: String) {\n    reportCommunity(communityId: $communityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": typeof types.ReportCommunityDocument,
    "\n  mutation JoinCommunity($communityId: ID!) {\n    joinCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n": typeof types.JoinCommunityDocument,
    "\n  mutation LeaveCommunity($communityId: ID!) {\n    leaveCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n": typeof types.LeaveCommunityDocument,
    "\n  query MatchCelebration($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      conversationId\n      otherProfile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": typeof types.MatchCelebrationDocument,
    "\n  query SearchMembers($search: String, $city: String, $first: Int) {\n    searchMembers(search: $search, city: $city, first: $first) {\n      hasMore\n      nodes {\n        id\n        displayName\n        age\n        city\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": typeof types.SearchMembersDocument,
    "\n  mutation EditMessage($messageId: ID!, $body: String!) {\n    editMessage(messageId: $messageId, body: $body) {\n      ...MessageFields\n    }\n  }\n": typeof types.EditMessageDocument,
    "\n  mutation SetProfileLike($profileId: ID!, $liked: Boolean!) {\n    setProfileLike(profileId: $profileId, liked: $liked) {\n      id\n      likeCount\n      likedByViewer\n    }\n  }\n": typeof types.SetProfileLikeDocument,
    "\n  query DiscoverInterests {\n    interests {\n      id\n      name\n      icon\n      category\n    }\n  }\n": typeof types.DiscoverInterestsDocument,
    "\n  query DiscoverActivities {\n    discoverActivities(first: 3) {\n      ...ActivityCardFields\n    }\n  }\n": typeof types.DiscoverActivitiesDocument,
    "\n  query Chemistry {\n    chemistryQueued\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n    chemistrySessions {\n      ...ChemistryFields\n    }\n  }\n": typeof types.ChemistryDocument,
    "\n  query ChemistrySession($id: ID!) {\n    chemistrySession(id: $id) {\n      ...ChemistryFields\n    }\n  }\n": typeof types.ChemistrySessionDocument,
    "\n  mutation StartChemistry {\n    startChemistrySession {\n      queued\n      message\n      status {\n        queued\n        paused\n        joinedAt\n        waitingSeconds\n      }\n      session {\n        id\n      }\n    }\n  }\n": typeof types.StartChemistryDocument,
    "\n  mutation LeaveChemistryQueue {\n    leaveChemistryQueue\n  }\n": typeof types.LeaveChemistryQueueDocument,
    "\n  mutation PauseChemistryQueue {\n    pauseChemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n": typeof types.PauseChemistryQueueDocument,
    "\n  query ChemistryQueueStatus {\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n": typeof types.ChemistryQueueStatusDocument,
    "\n  mutation SubmitChemistryAnswer($sessionId: ID!, $questionKey: String!, $answer: String!) {\n    submitChemistryAnswer(sessionId: $sessionId, questionKey: $questionKey, answer: $answer) {\n      ...ChemistryFields\n    }\n  }\n": typeof types.SubmitChemistryAnswerDocument,
    "\n  mutation AdvanceChemistry($sessionId: ID!) {\n    advanceChemistryStage(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": typeof types.AdvanceChemistryDocument,
    "\n  mutation RevealProfile($sessionId: ID!) {\n    revealProfile(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": typeof types.RevealProfileDocument,
    "\n  mutation AcceptChemistry($sessionId: ID!) {\n    acceptChemistryConnection(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": typeof types.AcceptChemistryDocument,
    "\n  mutation EndChemistry($sessionId: ID!) {\n    endChemistrySession(sessionId: $sessionId)\n  }\n": typeof types.EndChemistryDocument,
    "\n  query Gifts {\n    giftCatalogue {\n      ...GiftFields\n    }\n    myGiftInventory {\n      canClaimWeekly\n      nextClaimAt\n      weeklyAllowanceTotal\n      items {\n        quantity\n        gift {\n          ...GiftFields\n        }\n      }\n      received {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    giftHistory(first: 30) {\n      nodes {\n        id\n        message\n        direction\n        createdAt\n        gift {\n          ...GiftFields\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n": typeof types.GiftsDocument,
    "\n  mutation ClaimWeeklyGifts {\n    claimWeeklyGifts {\n      canClaimWeekly\n      nextClaimAt\n      items {\n        quantity\n        gift {\n          id\n        }\n      }\n    }\n  }\n": typeof types.ClaimWeeklyGiftsDocument,
    "\n  mutation SendGift($input: SendGiftInput!) {\n    sendGift(input: $input) {\n      id\n      gift {\n        id\n        name\n        icon\n        tone\n        animation\n      }\n    }\n  }\n": typeof types.SendGiftDocument,
    "\n  query LoveDna {\n    loveDnaQuestions {\n      id\n      key\n      section\n      prompt\n      kind\n      max\n      minLabel\n      maxLabel\n      choices {\n        value\n        label\n      }\n    }\n    myLoveDnaAnswers {\n      questionId\n      value\n      values\n      scale\n    }\n    myLoveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      shareUrl\n      computedAt\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    me {\n      id\n      privacy {\n        loveDnaVisibility\n        shareLoveDnaPublicly\n      }\n      profile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": typeof types.LoveDnaDocument,
    "\n  mutation SubmitLoveDnaAnswers($answers: [LoveDnaAnswerInput!]!) {\n    submitLoveDnaAnswers(answers: $answers) {\n      questionId\n    }\n  }\n": typeof types.SubmitLoveDnaAnswersDocument,
    "\n  mutation CalculateLoveDna {\n    calculateLoveDna {\n      archetype\n      title\n    }\n  }\n": typeof types.CalculateLoveDnaDocument,
    "\n  mutation UpdateLoveDnaPrivacy($visibility: SectionVisibility!, $sharePublicly: Boolean!) {\n    updateLoveDnaPrivacy(visibility: $visibility, sharePublicly: $sharePublicly) {\n      loveDnaVisibility\n      shareLoveDnaPublicly\n    }\n  }\n": typeof types.UpdateLoveDnaPrivacyDocument,
    "\n  query PublicLoveDna($slug: String!) {\n    publicLoveDna(slug: $slug) {\n      displayName\n      avatarSeed\n      result {\n        archetype\n        title\n        tagline\n        summary\n        loveLanguages\n        dimensions {\n          key\n          label\n          score\n        }\n      }\n    }\n  }\n": typeof types.PublicLoveDnaDocument,
    "\n  query VibeCheck {\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        category\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n    myStreaks {\n      kind\n      currentCount\n      longestCount\n      activeToday\n    }\n  }\n": typeof types.VibeCheckDocument,
    "\n  mutation AnswerVibeCheck($questionId: ID!, $choice: VibeChoice!) {\n    answerVibeCheck(questionId: $questionId, choice: $choice) {\n      reward\n      question {\n        id\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n  }\n": typeof types.AnswerVibeCheckDocument,
    "\n  mutation GenerateBio($input: BioSuggestionInput!) {\n    generateBioSuggestions(input: $input) {\n      suggestions\n      source\n      notice\n    }\n  }\n": typeof types.GenerateBioDocument,
    "\n  mutation ConversationStarters($matchId: ID!, $tone: String) {\n    generateConversationStarters(matchId: $matchId, tone: $tone) {\n      suggestions\n      source\n      notice\n    }\n  }\n": typeof types.ConversationStartersDocument,
    "\n  mutation DateIdeas($input: DateIdeasInput!) {\n    suggestDateIdeas(input: $input) {\n      suggestions\n      source\n      notice\n      verified {\n        kind\n        title\n        detail\n        link\n      }\n    }\n  }\n": typeof types.DateIdeasDocument,
    "\n  mutation ExplainCompatibility($profileId: ID!) {\n    explainCompatibility(profileId: $profileId) {\n      suggestions\n      source\n      notice\n    }\n  }\n": typeof types.ExplainCompatibilityDocument,
    "\n  query Cupid {\n    appConfig {\n      aiConfigured\n    }\n    me {\n      id\n      profile {\n        id\n        bio\n        city\n        displayName\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    eventCities {\n      slug\n      name\n      state\n    }\n  }\n": typeof types.CupidDocument,
    "\n  query DoubleDates {\n    myDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      status\n      isMine\n      members {\n        status\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    discoverDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      likedByMyGroup\n      members {\n        status\n        profile {\n          id\n          displayName\n          avatarSeed\n          age\n          isPhotoVerified\n          interests {\n            id\n            name\n            icon\n          }\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    doubleDateMatches {\n      id\n      conversationId\n      createdAt\n      groups {\n        id\n        name\n      }\n    }\n    doubleDateFriendOptions {\n      id\n      displayName\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n": typeof types.DoubleDatesDocument,
    "\n  mutation CreateDoubleDateGroup($input: CreateDoubleDateGroupInput!) {\n    createDoubleDateGroup(input: $input) {\n      id\n    }\n  }\n": typeof types.CreateDoubleDateGroupDocument,
    "\n  mutation RespondDoubleDate($groupId: ID!, $accept: Boolean!) {\n    respondToDoubleDateInvite(groupId: $groupId, accept: $accept) {\n      id\n      status\n    }\n  }\n": typeof types.RespondDoubleDateDocument,
    "\n  mutation LikeDoubleDateGroup($fromGroupId: ID!, $toGroupId: ID!) {\n    likeDoubleDateGroup(fromGroupId: $fromGroupId, toGroupId: $toGroupId) {\n      matched\n      match {\n        id\n        conversationId\n      }\n    }\n  }\n": typeof types.LikeDoubleDateGroupDocument,
    "\n  mutation LeaveDoubleDateGroup($groupId: ID!) {\n    leaveDoubleDateGroup(groupId: $groupId)\n  }\n": typeof types.LeaveDoubleDateGroupDocument,
    "\n  query MyProfile {\n    me {\n      id\n      profile {\n        ...ProfileFullFields\n      }\n      profileCompletion {\n        percent\n        missing\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n    myAchievements {\n      key\n      title\n      description\n      icon\n      progress\n      target\n      earned\n    }\n    myCompliments {\n      id\n      body\n      createdAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n  }\n": typeof types.MyProfileDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...ProfileFullFields\n    }\n  }\n": typeof types.UpdateProfileDocument,
    "\n  mutation SetIntentions($intentions: [Intention!]!, $energyLevels: [Int!]!) {\n    setIntentions(intentions: $intentions, energyLevels: $energyLevels) {\n      id\n      intentions\n      energyLevels\n    }\n  }\n": typeof types.SetIntentionsDocument,
    "\n  mutation SetInterests($interestIds: [ID!]!) {\n    setInterests(interestIds: $interestIds) {\n      id\n      interests {\n        id\n        name\n        icon\n      }\n    }\n  }\n": typeof types.SetInterestsDocument,
    "\n  mutation UpsertPrompts($prompts: [PromptInput!]!) {\n    upsertPrompts(prompts: $prompts) {\n      id\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n": typeof types.UpsertPromptsDocument,
    "\n  mutation CreateUpload($input: UploadRequestInput!) {\n    createUpload(input: $input) {\n      uploadUrl\n      method\n      token\n      maxBytes\n      headers {\n        name\n        value\n      }\n    }\n  }\n": typeof types.CreateUploadDocument,
    "\n  mutation UploadProfilePhoto($uploadToken: String!) {\n    uploadProfilePhoto(uploadToken: $uploadToken) {\n      id\n      url\n    }\n  }\n": typeof types.UploadProfilePhotoDocument,
    "\n  mutation ReorderProfilePhotos($photoIds: [ID!]!) {\n    reorderProfilePhotos(photoIds: $photoIds) {\n      id\n      url\n    }\n  }\n": typeof types.ReorderProfilePhotosDocument,
    "\n  mutation RemoveProfilePhoto($photoId: ID!) {\n    removeProfilePhoto(photoId: $photoId)\n  }\n": typeof types.RemoveProfilePhotoDocument,
    "\n  mutation HideCompliment($id: ID!, $report: Boolean) {\n    hideCompliment(id: $id, report: $report)\n  }\n": typeof types.HideComplimentDocument,
    "\n  mutation SendCompliment($profileId: ID!, $body: String!) {\n    sendCompliment(profileId: $profileId, body: $body)\n  }\n": typeof types.SendComplimentDocument,
    "\n  query Premium {\n    appConfig {\n      paymentsConfigured\n    }\n    subscriptionPlans {\n      id\n      code\n      name\n      description\n      priceLabel\n      features\n      purchasable\n    }\n    subscriptionStatus {\n      status\n      isPaid\n      currentPeriodEnd\n      plan {\n        id\n        code\n        name\n      }\n    }\n    paymentHistory {\n      id\n      reference\n      amountLabel\n      status\n      planName\n      createdAt\n    }\n  }\n": typeof types.PremiumDocument,
    "\n  mutation VerifyPayment($reference: String!) {\n    verifyPayment(reference: $reference)\n  }\n": typeof types.VerifyPaymentDocument,
    "\n  mutation CreateCheckout($planCode: PlanCode!) {\n    createCheckout(planCode: $planCode) {\n      authorizationUrl\n      reference\n    }\n  }\n": typeof types.CreateCheckoutDocument,
    "\n  query ProfileBoost {\n    profileBoost {\n      key\n      area\n      title\n      detail\n      href\n      done\n    }\n  }\n": typeof types.ProfileBoostDocument,
    "\n  fragment PublicEventCardFields on PublicEvent {\n    id\n    title\n    imageUrl\n    startsAt\n    endsAt\n    city\n    state\n    venueName\n    areaLabel\n    isFree\n    priceLabel\n    eventUrl\n    ticketUrl\n    organiserName\n    sourceLabel\n    planCount\n    category {\n      id\n      name\n      icon\n      tone\n    }\n  }\n": typeof types.PublicEventCardFieldsFragmentDoc,
    "\n  query PublicEvents($filter: PublicEventFilter, $after: String) {\n    publicEvents(filter: $filter, first: 12, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.PublicEventsDocument,
    "\n  query EventCities {\n    eventCities {\n      slug\n      name\n      state\n      active\n      upcomingCount\n    }\n  }\n": typeof types.EventCitiesDocument,
    "\n  query PublicEventDetail($id: ID!) {\n    publicEvent(id: $id) {\n      ...PublicEventCardFields\n      description\n      status\n      hidden\n      plans {\n        ...ActivityCardFields\n      }\n    }\n  }\n": typeof types.PublicEventDetailDocument,
    "\n  mutation SetActivityImage($activityId: ID!, $uploadToken: String!) {\n    setActivityImage(activityId: $activityId, uploadToken: $uploadToken) {\n      id\n      imageUrl\n    }\n  }\n": typeof types.SetActivityImageDocument,
    "\n  mutation RemoveActivityImage($activityId: ID!) {\n    removeActivityImage(activityId: $activityId) {\n      id\n      imageUrl\n    }\n  }\n": typeof types.RemoveActivityImageDocument,
    "\n  query AdminEventsPage($after: String) {\n    me {\n      id\n      role\n    }\n    adminEventSyncStatus {\n      total\n      hidden\n      addedByStaff\n      providers {\n        name\n        label\n        configured\n        help\n        lastRunAt\n        lastOk\n        lastError\n        lastUpserted\n      }\n    }\n    adminEventCities {\n      slug\n      name\n      state\n      active\n    }\n    adminExternalEvents(first: 30, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n        hidden\n        status\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    activityCategories {\n      id\n      name\n    }\n  }\n": typeof types.AdminEventsPageDocument,
    "\n  mutation AdminCreateExternalEvent($input: AdminEventInput!) {\n    adminCreateExternalEvent(input: $input) {\n      id\n    }\n  }\n": typeof types.AdminCreateExternalEventDocument,
    "\n  mutation AdminSetEventHidden($id: ID!, $hidden: Boolean!, $reason: String) {\n    adminSetEventHidden(id: $id, hidden: $hidden, reason: $reason) {\n      id\n      hidden\n    }\n  }\n": typeof types.AdminSetEventHiddenDocument,
    "\n  mutation AdminRunEventSync($everyState: Boolean) {\n    adminRunEventSync(everyState: $everyState)\n  }\n": typeof types.AdminRunEventSyncDocument,
    "\n  mutation AdminAddEventCity($name: String!, $state: String) {\n    adminAddEventCity(name: $name, state: $state) {\n      slug\n    }\n  }\n": typeof types.AdminAddEventCityDocument,
    "\n  mutation AdminSetEventCityActive($slug: String!, $active: Boolean!) {\n    adminSetEventCityActive(slug: $slug, active: $active) {\n      slug\n      active\n    }\n  }\n": typeof types.AdminSetEventCityActiveDocument,
    "\n  query Owambe {\n    owambe {\n      live\n      startsAt\n      endsAt\n      bonusAmount\n      canClaimBonus\n    }\n  }\n": typeof types.OwambeDocument,
    "\n  mutation ClaimOwambeBonus {\n    claimOwambeBonus\n  }\n": typeof types.ClaimOwambeBonusDocument,
    "\n  query GoldenHour {\n    goldenHour {\n      revealed\n      revealAt\n      closesAt\n    }\n  }\n": typeof types.GoldenHourDocument,
    "\n  query Shop {\n    mySoftCash {\n      balance\n    }\n    shopItems {\n      key\n      name\n      description\n      priceKobo\n      priceLabel\n      purchasable\n      owned\n      equipped\n    }\n  }\n": typeof types.ShopDocument,
    "\n  mutation BuyShopItem($key: String!) {\n    buyShopItem(key: $key) {\n      authorizationUrl\n      reference\n    }\n  }\n": typeof types.BuyShopItemDocument,
    "\n  mutation EquipShopItem($key: String) {\n    equipShopItem(key: $key)\n  }\n": typeof types.EquipShopItemDocument,
    "\n  query WeeklyWrapped {\n    weeklyWrapped {\n      name\n      streak\n      likesReceived\n      matchesMade\n      messagesSent\n      vibeAnswers\n      giftsReceived\n      dashedOut\n      dashedIn\n      title\n    }\n  }\n": typeof types.WeeklyWrappedDocument,
    "\n  query DateSpots($city: String) {\n    dateSpots(city: $city) {\n      name\n      area\n      kind\n      note\n    }\n  }\n": typeof types.DateSpotsDocument,
    "\n  query DateBet($matchId: ID!) {\n    dateBet(matchId: $matchId) {\n      id\n      matchId\n      amount\n      status\n      proposedByMe\n      iPaid\n    }\n  }\n": typeof types.DateBetDocument,
    "\n  mutation ProposeDateBet($matchId: ID!, $amount: Float!) {\n    proposeDateBet(matchId: $matchId, amount: $amount) {\n      id\n      status\n    }\n  }\n": typeof types.ProposeDateBetDocument,
    "\n  mutation AnswerDateBet($id: ID!, $accept: Boolean!) {\n    answerDateBet(id: $id, accept: $accept) {\n      id\n      status\n      iPaid\n    }\n  }\n": typeof types.AnswerDateBetDocument,
    "\n  mutation WriteVouch($subjectId: ID!, $body: String!) {\n    writeVouch(subjectId: $subjectId, body: $body) {\n      id\n    }\n  }\n": typeof types.WriteVouchDocument,
    "\n  mutation RemoveVouch($id: ID!) {\n    removeVouch(id: $id)\n  }\n": typeof types.RemoveVouchDocument,
    "\n  mutation SetMood($mood: String) {\n    setMood(mood: $mood)\n  }\n": typeof types.SetMoodDocument,
    "\n  mutation SetSlowReveal($matchId: ID!, $enabled: Boolean!) {\n    setSlowReveal(matchId: $matchId, enabled: $enabled)\n  }\n": typeof types.SetSlowRevealDocument,
    "\n  mutation SaveVoiceIntro($uploadToken: String!) {\n    saveVoiceIntro(uploadToken: $uploadToken)\n  }\n": typeof types.SaveVoiceIntroDocument,
    "\n  mutation RemoveVoiceIntro {\n    removeVoiceIntro\n  }\n": typeof types.RemoveVoiceIntroDocument,
    "\n  fragment TwoTruthsFields on TwoTruthsGame {\n    id\n    authorName\n    authorIsMe\n    statements\n    done\n    lieIndex\n    myGuess\n    guessedRight\n  }\n": typeof types.TwoTruthsFieldsFragmentDoc,
    "\n  mutation StartTwoTruths($conversationId: ID!, $statements: [String!]!, $lieIndex: Int!) {\n    startTwoTruths(conversationId: $conversationId, statements: $statements, lieIndex: $lieIndex) {\n      ...TwoTruthsFields\n    }\n  }\n": typeof types.StartTwoTruthsDocument,
    "\n  mutation GuessTwoTruths($id: ID!, $guess: Int!) {\n    guessTwoTruths(id: $id, guess: $guess) {\n      ...TwoTruthsFields\n    }\n  }\n": typeof types.GuessTwoTruthsDocument,
    "\n  mutation SaveCoverPhoto($uploadToken: String!) {\n    saveCoverPhoto(uploadToken: $uploadToken)\n  }\n": typeof types.SaveCoverPhotoDocument,
    "\n  mutation RemoveCoverPhoto {\n    removeCoverPhoto\n  }\n": typeof types.RemoveCoverPhotoDocument,
    "\n  fragment ProfileCardFields on Profile {\n    id\n    displayName\n    age\n    city\n    avatarSeed\n    isPhotoVerified\n    intentions\n    energyLevels\n    datingEnabled\n    friendshipEnabled\n    lastActiveLabel\n    mood\n    frame\n    photos {\n      id\n      url\n      avatarSeed\n    }\n  }\n": typeof types.ProfileCardFieldsFragmentDoc,
    "\n  fragment ProfileFullFields on Profile {\n    ...ProfileCardFields\n    voiceIntroUrl\n    coverUrl\n    vouchCount\n    vouches {\n      id\n      body\n      createdAt\n      author {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    softCashReceived\n    softCashTitle\n    bio\n    gender\n    genderLabel\n    pronouns\n    occupation\n    education\n    countryCode\n    energyLevels\n    currentMode\n    communicationStyle\n    loveLanguages\n    coreValues\n    favouriteActivities\n    isMe\n    interests {\n      id\n      slug\n      name\n      icon\n      category\n    }\n    lifestyle {\n      key\n      value\n    }\n    prompts {\n      key\n      prompt\n      answer\n    }\n    badges {\n      key\n      title\n    }\n    loveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    likeCount\n    likedByViewer\n    giftsReceivedCount\n    relationship {\n      likedByMe\n      likesMe\n      matchId\n      matchMode\n      conversationId\n      blockedByMe\n    }\n  }\n": typeof types.ProfileFullFieldsFragmentDoc,
    "\n  fragment ViewerFields on Viewer {\n    id\n    email\n    emailVerified\n    phone\n    phoneVerified\n    role\n    status\n    statusReason\n    suspendedUntil\n    onboardingCompleted\n    deletionRequestedAt\n    profile {\n      ...ProfileCardFields\n      currentMode\n      countryCode\n    }\n  }\n": typeof types.ViewerFieldsFragmentDoc,
    "\n  fragment DiscoveryCardFields on DiscoveryCard {\n    mode\n    availableModes\n    strength\n    reasons {\n      kind\n      label\n    }\n    sharedInterests {\n      id\n      name\n      icon\n    }\n    profile {\n      ...ProfileCardFields\n      bio\n      occupation\n      energyLevels\n      interests {\n        id\n        name\n        icon\n      }\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n": typeof types.DiscoveryCardFieldsFragmentDoc,
    "\n  fragment MessageFields on Message {\n    id\n    conversationId\n    senderId\n    isMine\n    kind\n    body\n    mediaUrl\n    safetyTip\n    createdAt\n    edited\n    editedAt\n    replyTo {\n      id\n      senderName\n      isMine\n      preview\n      deleted\n    }\n    deleted\n    readByOthers\n    gift {\n      slug\n      name\n      emoji\n    }\n    sender {\n      id\n      displayName\n      isPhotoVerified\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n": typeof types.MessageFieldsFragmentDoc,
    "\n  fragment ActivityCardFields on Activity {\n    id\n    title\n    startsAt\n    endsAt\n    areaLabel\n    city\n    maxParticipants\n    participantCount\n    spotsLeft\n    imageUrl\n    externalEvent {\n      id\n      title\n    }\n    intention\n    status\n    isHost\n    isParticipant\n    myRequestStatus\n    pendingRequests {\n      id\n    }\n    category {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    host {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n": typeof types.ActivityCardFieldsFragmentDoc,
    "\n  fragment GiftFields on Gift {\n    id\n    slug\n    name\n    description\n    category\n    isPremium\n    priceLabel\n    romantic\n    audience\n    icon\n    tone\n    animation\n    weeklyAllowance\n    available\n    availabilityNote\n  }\n": typeof types.GiftFieldsFragmentDoc,
    "\n  fragment JourneyFields on ConnectionJourney {\n    matchId\n    mode\n    stage\n    stageKey\n    paused\n    hiddenByMe\n    relationshipStatus\n    proposedStatus\n    proposedByMe\n    availableStatuses\n    anniversaryOn\n    remindersEnabled\n    suggestions\n    stages {\n      stage\n      key\n      title\n      description\n      reached\n    }\n    milestones {\n      key\n      title\n      description\n      kind\n      achieved\n      achievedAt\n      confirmedByMe\n      confirmedByThem\n    }\n  }\n": typeof types.JourneyFieldsFragmentDoc,
    "\n  fragment ChemistryFields on ChemistrySession {\n    id\n    stage\n    stageNumber\n    iAdvanced\n    partnerAdvanced\n    iRevealed\n    partnerRevealed\n    iAccepted\n    partnerAccepted\n    matchId\n    matchingAnswers\n    createdAt\n    updatedAt\n    partner {\n      alias\n      avatarSeed\n      revealed\n      sharedInterestCount\n      profile {\n        ...ProfileCardFields\n        bio\n      }\n    }\n    prompts {\n      key\n      prompt\n      kind\n      options\n      optional\n      myAnswer\n      partnerAnswer\n      partnerAnswered\n    }\n    history {\n      key\n      prompt\n      myAnswer\n      partnerAnswer\n    }\n  }\n": typeof types.ChemistryFieldsFragmentDoc,
    "\n  fragment NotificationFields on Notification {\n    id\n    kind\n    title\n    body\n    link\n    readAt\n    createdAt\n  }\n": typeof types.NotificationFieldsFragmentDoc,
    "\n  fragment ChallengeRunFields on ChallengeRun {\n    id\n    matchId\n    startedByMe\n    iCompleted\n    partnerCompleted\n    completedAt\n    createdAt\n    myAnswers {\n      key\n      answer\n    }\n    partnerAnswers {\n      key\n      answer\n    }\n    challenge {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n      questions {\n        key\n        prompt\n        kind\n        options\n      }\n    }\n  }\n": typeof types.ChallengeRunFieldsFragmentDoc,
    "\n  query PushPublicKey {\n    pushPublicKey\n  }\n": typeof types.PushPublicKeyDocument,
    "\n  mutation SavePushSubscription($input: PushSubscriptionInput!) {\n    savePushSubscription(input: $input)\n  }\n": typeof types.SavePushSubscriptionDocument,
    "\n  mutation RemovePushSubscription($endpoint: String!) {\n    removePushSubscription(endpoint: $endpoint)\n  }\n": typeof types.RemovePushSubscriptionDocument,
    "\n  mutation SendTestPush {\n    sendTestPush\n  }\n": typeof types.SendTestPushDocument,
    "\n  query MySoftCash {\n    mySoftCash {\n      welcomeSeen\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      minimumSend\n      dailyCapPerPerson\n      nextRefillAt\n    }\n  }\n": typeof types.MySoftCashDocument,
    "\n  query SoftCashPage {\n    mySoftCash {\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      nextRefillAt\n    }\n    mySoftCashRequests {\n      id\n      amount\n      note\n      createdAt\n      from {\n        id\n        gender\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCashHistory {\n      id\n      direction\n      amount\n      style\n      note\n      createdAt\n      counterpart {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    generous: softCashLeaderboard(board: GENEROUS) {\n      ...SoftCashRankingFields\n    }\n    adored: softCashLeaderboard(board: ADORED) {\n      ...SoftCashRankingFields\n    }\n  }\n": typeof types.SoftCashPageDocument,
    "\n  fragment SoftCashRankingFields on SoftCashRanking {\n    rank\n    amount\n    title\n    profile {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n": typeof types.SoftCashRankingFieldsFragmentDoc,
    "\n  query SoftCashPeople($search: String) {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          isPhotoVerified\n          city\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    searchMembers(search: $search, first: 30) {\n      nodes {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        city\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": typeof types.SoftCashPeopleDocument,
    "\n  mutation RequestSoftCash($targetId: ID!, $amount: Float!, $note: String) {\n    requestSoftCash(targetId: $targetId, amount: $amount, note: $note)\n  }\n": typeof types.RequestSoftCashDocument,
    "\n  mutation AnswerSoftCashRequest($id: ID!, $accept: Boolean!) {\n    answerSoftCashRequest(id: $id, accept: $accept) {\n      balance\n    }\n  }\n": typeof types.AnswerSoftCashRequestDocument,
    "\n  mutation MarkSoftCashWelcomeSeen {\n    markSoftCashWelcomeSeen\n  }\n": typeof types.MarkSoftCashWelcomeSeenDocument,
    "\n  mutation SendSoftCash($recipientId: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) {\n    sendSoftCash(recipientId: $recipientId, amount: $amount, style: $style, note: $note) {\n      balance\n      totalSent\n      title\n    }\n  }\n": typeof types.SendSoftCashDocument,
    "\n  query Settings {\n    me {\n      ...ViewerFields\n      emailNotifications\n      privacy {\n        profileVisibility\n        showAge\n        showCity\n        vibeAnswersVisibility\n        loveDnaVisibility\n        allowGiftsFrom\n        allowCompliments\n        streaksEnabled\n        readReceipts\n        showOnlineStatus\n        shareLoveDnaPublicly\n        analyticsConsent\n      }\n      preferences {\n        mode\n        discoverable\n        minAge\n        maxAge\n        genders\n        maxDistanceKm\n        sameCountryOnly\n        acceptableIntentions\n      }\n      profile {\n        id\n        intentions\n        energyLevels\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n    blockedUsers {\n      userId\n      displayName\n      avatarSeed\n      blockedAt\n    }\n    myReports {\n      id\n      targetKind\n      reason\n      status\n      createdAt\n    }\n    safetyCheckins {\n      id\n      label\n      checkInAt\n      status\n      trustedContactName\n      hasTrustedContactEmail\n      confirmedAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n    safetyTips\n  }\n": typeof types.SettingsDocument,
    "\n  mutation SetEmailNotifications($enabled: Boolean!) {\n    setEmailNotifications(enabled: $enabled)\n  }\n": typeof types.SetEmailNotificationsDocument,
    "\n  mutation UpdatePrivacy($input: PrivacySettingsInput!) {\n    updatePrivacySettings(input: $input) {\n      profileVisibility\n      showAge\n      showCity\n      vibeAnswersVisibility\n      loveDnaVisibility\n      allowGiftsFrom\n      allowCompliments\n      streaksEnabled\n      readReceipts\n      showOnlineStatus\n      shareLoveDnaPublicly\n      analyticsConsent\n    }\n  }\n": typeof types.UpdatePrivacyDocument,
    "\n  mutation UpdatePreferences($input: DiscoveryPreferencesInput!) {\n    updateDatingPreferences(input: $input) {\n      mode\n      discoverable\n      minAge\n      maxAge\n      genders\n      maxDistanceKm\n      sameCountryOnly\n      acceptableIntentions\n    }\n  }\n": typeof types.UpdatePreferencesDocument,
    "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n": typeof types.BlockUserDocument,
    "\n  mutation UnblockUser($userId: ID!) {\n    unblockUser(userId: $userId)\n  }\n": typeof types.UnblockUserDocument,
    "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input) {\n      id\n      status\n    }\n  }\n": typeof types.ReportUserDocument,
    "\n  mutation ReportActivity($activityId: ID!, $reason: ReportReason!, $details: String) {\n    reportActivity(activityId: $activityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": typeof types.ReportActivityDocument,
    "\n  mutation ReportMessage($messageId: ID!, $reason: ReportReason!, $details: String) {\n    reportMessage(messageId: $messageId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": typeof types.ReportMessageDocument,
    "\n  mutation DeleteAccount($confirmation: String!) {\n    deleteAccount(confirmation: $confirmation)\n  }\n": typeof types.DeleteAccountDocument,
    "\n  mutation ScheduleCheckin($input: SafetyCheckinInput!) {\n    scheduleSafetyCheckin(input: $input) {\n      id\n    }\n  }\n": typeof types.ScheduleCheckinDocument,
    "\n  mutation ConfirmCheckin($id: ID!) {\n    confirmSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.ConfirmCheckinDocument,
    "\n  mutation CancelCheckin($id: ID!) {\n    cancelSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n": typeof types.CancelCheckinDocument,
    "\n  mutation RequestPhotoVerification {\n    requestPhotoVerification {\n      status\n      poseHint\n    }\n  }\n": typeof types.RequestPhotoVerificationDocument,
    "\n  mutation SubmitPhotoVerification($uploadToken: String!) {\n    submitPhotoVerification(uploadToken: $uploadToken) {\n      status\n      poseHint\n    }\n  }\n": typeof types.SubmitPhotoVerificationDocument,
    "\n  query AdminDashboard {\n    me {\n      id\n      role\n    }\n    adminStats {\n      totalUsers\n      activeUsers7d\n      newUsers7d\n      photoVerifiedUsers\n      pendingVerifications\n      openReports\n      openActivityReports\n      suspendedUsers\n      bannedUsers\n      giftsSent7d\n      activeSubscriptions\n      matches7d\n      messages7d\n      signupsByDay {\n        date\n        count\n      }\n    }\n  }\n": typeof types.AdminDashboardDocument,
    "\n  query AdminFinance {\n    adminGiftOverview {\n      totalSent\n      sent7d\n      topGifts {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    adminSubscriptionOverview {\n      paymentsConfigured\n      paymentsSucceeded30d\n      revenueKobo30d\n      activeByPlan {\n        plan\n        count\n      }\n    }\n  }\n": typeof types.AdminFinanceDocument,
    "\n  fragment AdminUserFields on AdminUserSummary {\n    id\n    displayName\n    email\n    role\n    status\n    statusReason\n    photoVerified\n    reportsAgainst\n    createdAt\n    lastActiveAt\n    photoStrikes\n  }\n": typeof types.AdminUserFieldsFragmentDoc,
    "\n  query ModerationQueue($status: ReportStatus, $after: String) {\n    moderationQueue(status: $status, first: 20, after: $after) {\n      nodes {\n        id\n        targetKind\n        targetId\n        reason\n        details\n        status\n        createdAt\n        resolutionNote\n        contentPreview\n        priorReportsAgainstTarget\n        reporter {\n          ...AdminUserFields\n        }\n        targetUser {\n          ...AdminUserFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.ModerationQueueDocument,
    "\n  mutation ReviewReport($reportId: ID!, $decision: ReportDecision!, $note: String!, $suspendDays: Int) {\n    reviewReport(reportId: $reportId, decision: $decision, note: $note, suspendDays: $suspendDays) {\n      id\n      status\n    }\n  }\n": typeof types.ReviewReportDocument,
    "\n  query AdminUsers($search: String, $status: AccountStatus, $after: String) {\n    me {\n      id\n      role\n    }\n    adminUsers(search: $search, status: $status, first: 25, after: $after) {\n      nodes {\n        ...AdminUserFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.AdminUsersDocument,
    "\n  mutation SuspendUser($userId: ID!, $days: Int!, $reason: String!) {\n    suspendUser(userId: $userId, days: $days, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": typeof types.SuspendUserDocument,
    "\n  mutation BanUser($userId: ID!, $reason: String!) {\n    banUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": typeof types.BanUserDocument,
    "\n  mutation RestoreUser($userId: ID!, $reason: String!) {\n    restoreUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": typeof types.RestoreUserDocument,
    "\n  mutation SetUserRole($userId: ID!, $role: UserRole!, $reason: String!) {\n    setUserRole(userId: $userId, role: $role, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": typeof types.SetUserRoleDocument,
    "\n  query VerificationQueue {\n    verificationQueue {\n      id\n      kind\n      status\n      priority\n      poseHint\n      evidenceUrl\n      evidenceSeed\n      createdAt\n      user {\n        ...AdminUserFields\n      }\n    }\n  }\n": typeof types.VerificationQueueDocument,
    "\n  mutation ReviewVerification($recordId: ID!, $approve: Boolean!, $note: String!) {\n    reviewVerification(recordId: $recordId, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n": typeof types.ReviewVerificationDocument,
    "\n  query AuditLogs($after: String) {\n    auditLogs(first: 40, after: $after) {\n      nodes {\n        id\n        action\n        targetType\n        targetId\n        metadata\n        createdAt\n        actor {\n          id\n          displayName\n          role\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.AuditLogsDocument,
    "\n  query AdminContent {\n    adminActivities {\n      id\n      title\n      description\n      city\n      status\n      startsAt\n      participantCount\n      host {\n        ...AdminUserFields\n      }\n    }\n    adminCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      createdAt\n      creator {\n        ...AdminUserFields\n      }\n    }\n    adminPhotoAlbums {\n      user {\n        ...AdminUserFields\n      }\n      strikes\n      photos {\n        id\n        url\n        createdAt\n      }\n    }\n  }\n": typeof types.AdminContentDocument,
    "\n  query AdminAttention {\n    adminAttention {\n      pendingVerifications\n      openReports\n    }\n  }\n": typeof types.AdminAttentionDocument,
    "\n  query MyPhotoStrikes {\n    myPhotoStrikes {\n      count\n      limit\n      items {\n        id\n        label\n        note\n        createdAt\n      }\n    }\n  }\n": typeof types.MyPhotoStrikesDocument,
    "\n  mutation AdminRemoveActivity($activityId: ID!, $reason: String!) {\n    adminRemoveActivity(activityId: $activityId, reason: $reason)\n  }\n": typeof types.AdminRemoveActivityDocument,
    "\n  mutation AdminDeleteCommunity($communityId: ID!, $reason: String!) {\n    adminDeleteCommunity(communityId: $communityId, reason: $reason)\n  }\n": typeof types.AdminDeleteCommunityDocument,
    "\n  mutation AdminRemovePhoto($photoId: ID!, $category: PhotoRemovalCategory!, $note: String, $countsAsStrike: Boolean!) {\n    adminRemovePhoto(photoId: $photoId, category: $category, note: $note, countsAsStrike: $countsAsStrike) {\n      strikes\n      strikeLimit\n      banned\n    }\n  }\n": typeof types.AdminRemovePhotoDocument,
    "\n  mutation AdminDeleteUser($userId: ID!, $reason: String!) {\n    adminDeleteUser(userId: $userId, reason: $reason)\n  }\n": typeof types.AdminDeleteUserDocument,
    "\n  mutation AdminSendAnnouncement($title: String!, $body: String!) {\n    adminSendAnnouncement(title: $title, body: $body)\n  }\n": typeof types.AdminSendAnnouncementDocument,
    "\n  query MyDataExport {\n    myDataExport\n  }\n": typeof types.MyDataExportDocument,
};
const documents: Documents = {
    "\n  query AppShell {\n    me {\n      ...ViewerFields\n    }\n    appConfig {\n      authProvider\n      aiConfigured\n      paymentsConfigured\n      emailConfigured\n      smsConfigured\n      googleConfigured\n    }\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n": types.AppShellDocument,
    "\n  query AppConfig {\n    appConfig {\n      authProvider\n      emailConfigured\n      googleConfigured\n    }\n  }\n": types.AppConfigDocument,
    "\n  query PendingGoogleSignup {\n    pendingGoogleSignup {\n      email\n      name\n    }\n  }\n": types.PendingGoogleSignupDocument,
    "\n  mutation CompleteGoogleSignup($input: GoogleSignupInput!) {\n    completeGoogleSignup(input: $input) {\n      viewer {\n        id\n      }\n    }\n  }\n": types.CompleteGoogleSignupDocument,
    "\n  mutation Register($input: RegisterInput!) {\n    register(input: $input) {\n      requiresEmailConfirmation\n      viewer {\n        id\n        onboardingCompleted\n      }\n    }\n  }\n": types.RegisterDocument,
    "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      viewer {\n        id\n        onboardingCompleted\n        role\n      }\n    }\n  }\n": types.LoginDocument,
    "\n  mutation Logout {\n    logout\n  }\n": types.LogoutDocument,
    "\n  mutation RequestPasswordReset($email: String!) {\n    requestPasswordReset(email: $email) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": types.RequestPasswordResetDocument,
    "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n": types.ResetPasswordDocument,
    "\n  mutation VerifyEmail($token: String!) {\n    verifyEmail(token: $token) {\n      id\n      emailVerified\n    }\n  }\n": types.VerifyEmailDocument,
    "\n  mutation RequestEmailVerification {\n    requestEmailVerification {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": types.RequestEmailVerificationDocument,
    "\n  mutation RequestPhoneVerification($phone: String!) {\n    requestPhoneVerification(phone: $phone) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n": types.RequestPhoneVerificationDocument,
    "\n  mutation VerifyPhone($code: String!) {\n    verifyPhone(code: $code) {\n      id\n      phone\n      phoneVerified\n    }\n  }\n": types.VerifyPhoneDocument,
    "\n  query Onboarding {\n    me {\n      ...ViewerFields\n      profile {\n        id\n        displayName\n        city\n        gender\n        bio\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n  }\n": types.OnboardingDocument,
    "\n  mutation CompleteOnboarding($input: OnboardingInput!) {\n    completeOnboarding(input: $input) {\n      id\n      onboardingCompleted\n    }\n  }\n": types.CompleteOnboardingDocument,
    "\n  mutation SwitchMode($mode: DiscoveryMode!) {\n    switchMode(mode: $mode) {\n      id\n      profile {\n        id\n        currentMode\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n  }\n": types.SwitchModeDocument,
    "\n  query Home {\n    me {\n      id\n      emailVerified\n      profileCompletion {\n        percent\n        missing\n      }\n      profile {\n        id\n        displayName\n        currentMode\n        intentions\n        isPhotoVerified\n        avatarSeed\n        mood\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCash {\n      balance\n      title\n    }\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        myChoice\n        stats {\n          percentA\n          percentB\n          totalAnswers\n        }\n      }\n      streak {\n        currentCount\n        activeToday\n      }\n    }\n    dailyConnection {\n      ...DiscoveryCardFields\n    }\n    discoverActivities(first: 4) {\n      ...ActivityCardFields\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    myMatches(first: 8) {\n      nodes {\n        id\n        mode\n        createdAt\n        unreadCount\n        conversationId\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n        }\n      }\n    }\n    myGiftInventory {\n      canClaimWeekly\n      weeklyAllowanceTotal\n    }\n    giftHistory(direction: RECEIVED, first: 3) {\n      nodes {\n        id\n        message\n        createdAt\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    unreadCounts {\n      activityRequests\n      messages\n      likes\n      notifications\n    }\n  }\n": types.HomeDocument,
    "\n  query Notifications($after: String) {\n    notifications(first: 30, after: $after) {\n      nodes {\n        ...NotificationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.NotificationsDocument,
    "\n  mutation MarkNotificationRead($id: ID) {\n    markNotificationRead(id: $id)\n  }\n": types.MarkNotificationReadDocument,
    "\n  subscription NotificationReceived {\n    notificationReceived {\n      ...NotificationFields\n    }\n  }\n": types.NotificationReceivedDocument,
    "\n  query UnreadCounts {\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n": types.UnreadCountsDocument,
    "\n  query Discover($mode: DiscoveryMode, $limit: Int, $filters: DiscoveryFilters) {\n    discoverProfiles(mode: $mode, limit: $limit, filters: $filters) {\n      mode\n      poolExhausted\n      notice\n      cards {\n        ...DiscoveryCardFields\n      }\n    }\n  }\n": types.DiscoverDocument,
    "\n  mutation SendLike($input: SendLikeInput!) {\n    sendLike(input: $input) {\n      isNewMatch\n      like {\n        id\n        mode\n      }\n      match {\n        id\n        mode\n        conversationId\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n": types.SendLikeDocument,
    "\n  mutation PassProfile($profileId: ID!, $mode: ConnectionMode!) {\n    passProfile(profileId: $profileId, mode: $mode)\n  }\n": types.PassProfileDocument,
    "\n  mutation UndoLike($profileId: ID!, $mode: ConnectionMode!) {\n    undoLike(profileId: $profileId, mode: $mode)\n  }\n": types.UndoLikeDocument,
    "\n  query Compatibility($profileId: ID!, $mode: ConnectionMode) {\n    compatibilityExplanation(profileId: $profileId, mode: $mode) {\n      mode\n      intentionCompatible\n      intentionAlignment\n      highlights\n      differences\n      disclaimer\n      sharedInterests {\n        id\n        name\n        icon\n      }\n    }\n  }\n": types.CompatibilityDocument,
    "\n  query Profile($id: ID!) {\n    profile(id: $id) {\n      ...ProfileFullFields\n      vibeAnswers(limit: 6) {\n        choice\n        answeredOn\n        question {\n          id\n          prompt\n          optionA\n          optionB\n          myChoice\n        }\n      }\n    }\n  }\n": types.ProfileDocument,
    "\n  query Matches {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        source\n        createdAt\n        unreadCount\n        conversationId\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n        }\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n          relationshipStatus\n        }\n      }\n    }\n    received: myLikes(direction: RECEIVED, first: 50) {\n      nodes {\n        id\n        mode\n        comment\n        createdAt\n        profile {\n          ...ProfileCardFields\n          bio\n        }\n      }\n    }\n    sent: myLikes(direction: SENT, first: 50) {\n      nodes {\n        id\n        mode\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n": types.MatchesDocument,
    "\n  query MatchDetail($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      source\n      createdAt\n      endedAt\n      conversationId\n      otherProfile {\n        ...ProfileFullFields\n      }\n      journey {\n        ...JourneyFields\n      }\n    }\n    challengeRuns(matchId: $id) {\n      ...ChallengeRunFields\n    }\n    challenges {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n    }\n  }\n": types.MatchDetailDocument,
    "\n  mutation Unmatch($matchId: ID!, $reason: String) {\n    unmatch(matchId: $matchId, reason: $reason)\n  }\n": types.UnmatchDocument,
    "\n  mutation ConfirmMilestone($matchId: ID!, $key: MutualMilestoneKey!, $confirmed: Boolean!) {\n    confirmMilestone(matchId: $matchId, key: $key, confirmed: $confirmed) {\n      ...JourneyFields\n    }\n  }\n": types.ConfirmMilestoneDocument,
    "\n  mutation UpdateRelationshipStatus($matchId: ID!, $status: RelationshipStatus!) {\n    updateRelationshipStatus(matchId: $matchId, status: $status) {\n      ...JourneyFields\n    }\n  }\n": types.UpdateRelationshipStatusDocument,
    "\n  mutation RespondToRelationshipStatus($matchId: ID!, $accept: Boolean!) {\n    respondToRelationshipStatus(matchId: $matchId, accept: $accept) {\n      ...JourneyFields\n    }\n  }\n": types.RespondToRelationshipStatusDocument,
    "\n  mutation UpdateConnectionProgress($matchId: ID!, $input: JourneySettingsInput!) {\n    updateConnectionProgress(matchId: $matchId, input: $input) {\n      ...JourneyFields\n    }\n  }\n": types.UpdateConnectionProgressDocument,
    "\n  mutation StartChallenge($challengeId: ID!, $matchId: ID!) {\n    startChallenge(challengeId: $challengeId, matchId: $matchId) {\n      ...ChallengeRunFields\n    }\n  }\n": types.StartChallengeDocument,
    "\n  mutation CompleteChallenge($runId: ID!, $answers: [ChallengeAnswerInput!]!) {\n    completeChallenge(runId: $runId, answers: $answers) {\n      ...ChallengeRunFields\n    }\n  }\n": types.CompleteChallengeDocument,
    "\n  query Conversations {\n    conversations(first: 50) {\n      nodes {\n        id\n        kind\n        title\n        unreadCount\n        closed\n        matchMode\n        imageUrl\n        updatedAt\n        otherProfile {\n          ...ProfileCardFields\n        }\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n          deleted\n        }\n      }\n    }\n  }\n": types.ConversationsDocument,
    "\n  query Conversation($id: ID!, $before: String) {\n    conversation(id: $id) {\n      id\n      kind\n      title\n      closed\n      canSend\n      matchId\n      matchMode\n      activityId\n      hostId\n      slowReveal\n      revealProgress\n      twoTruths {\n        ...TwoTruthsFields\n      }\n      otherProfile {\n        ...ProfileCardFields\n      }\n      members {\n        userId\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    messages(conversationId: $id, first: 40, before: $before) {\n      nodes {\n        ...MessageFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.ConversationDocument,
    "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...MessageFields\n    }\n  }\n": types.SendMessageDocument,
    "\n  mutation MarkRead($conversationId: ID!) {\n    markMessageRead(conversationId: $conversationId)\n  }\n": types.MarkReadDocument,
    "\n  mutation DeleteMessage($messageId: ID!) {\n    deleteMessage(messageId: $messageId)\n  }\n": types.DeleteMessageDocument,
    "\n  mutation SetTyping($conversationId: ID!, $typing: Boolean!) {\n    setTyping(conversationId: $conversationId, typing: $typing)\n  }\n": types.SetTypingDocument,
    "\n  subscription MessageReceived($conversationId: ID) {\n    messageReceived(conversationId: $conversationId) {\n      ...MessageFields\n    }\n  }\n": types.MessageReceivedDocument,
    "\n  subscription TypingStatus($conversationId: ID!) {\n    typingStatus(conversationId: $conversationId) {\n      typing\n      profile {\n        id\n        displayName\n      }\n    }\n  }\n": types.TypingStatusDocument,
    "\n  query Activities($filter: ActivityFilter, $after: String) {\n    activityCategories {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    activities(filter: $filter, first: 18, after: $after) {\n      nodes {\n        ...ActivityCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    discoverCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      isMember\n      isMine\n      conversationId\n      creator {\n        id\n        displayName\n      }\n      category {\n        icon\n        tone\n      }\n    }\n  }\n": types.ActivitiesDocument,
    "\n  query ActivityDetail($id: ID!) {\n    activity(id: $id) {\n      ...ActivityCardFields\n      description\n      conversationId\n      safetyTips\n      cancelReason\n      participants {\n        ...ProfileCardFields\n      }\n      pendingRequests {\n        id\n        message\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n": types.ActivityDetailDocument,
    "\n  query ActivityCategories {\n    activityCategories {\n      id\n      name\n      icon\n      tone\n    }\n    me {\n      id\n      profile {\n        id\n        city\n        countryCode\n        datingEnabled\n      }\n    }\n  }\n": types.ActivityCategoriesDocument,
    "\n  mutation CreateActivity($input: ActivityInput!) {\n    createActivity(input: $input) {\n      id\n    }\n  }\n": types.CreateActivityDocument,
    "\n  mutation UpdateActivity($id: ID!, $input: ActivityInput!) {\n    updateActivity(id: $id, input: $input) {\n      id\n    }\n  }\n": types.UpdateActivityDocument,
    "\n  mutation SetAnniversary($matchId: ID!, $date: Date) {\n    setAnniversary(matchId: $matchId, date: $date) {\n      ...JourneyFields\n    }\n  }\n": types.SetAnniversaryDocument,
    "\n  mutation RequestToJoin($activityId: ID!, $message: String) {\n    requestToJoinActivity(activityId: $activityId, message: $message) {\n      id\n      myRequestStatus\n    }\n  }\n": types.RequestToJoinDocument,
    "\n  mutation WithdrawRequest($activityId: ID!) {\n    withdrawActivityRequest(activityId: $activityId) {\n      id\n      myRequestStatus\n    }\n  }\n": types.WithdrawRequestDocument,
    "\n  mutation ApproveRequest($requestId: ID!) {\n    approveActivityRequest(requestId: $requestId) {\n      id\n      participantCount\n      spotsLeft\n      status\n    }\n  }\n": types.ApproveRequestDocument,
    "\n  mutation DeclineRequest($requestId: ID!) {\n    declineActivityRequest(requestId: $requestId) {\n      id\n    }\n  }\n": types.DeclineRequestDocument,
    "\n  mutation LeaveActivity($activityId: ID!) {\n    leaveActivity(activityId: $activityId) {\n      id\n      isParticipant\n    }\n  }\n": types.LeaveActivityDocument,
    "\n  mutation CancelActivity($activityId: ID!, $reason: String!) {\n    cancelActivity(activityId: $activityId, reason: $reason) {\n      id\n      status\n    }\n  }\n": types.CancelActivityDocument,
    "\n  mutation CreateCommunity($input: CommunityInput!) {\n    createCommunity(input: $input) {\n      id\n      name\n      conversationId\n    }\n  }\n": types.CreateCommunityDocument,
    "\n  mutation DeleteCommunity($communityId: ID!) {\n    deleteCommunity(communityId: $communityId)\n  }\n": types.DeleteCommunityDocument,
    "\n  mutation ReportCommunity($communityId: ID!, $reason: ReportReason!, $details: String) {\n    reportCommunity(communityId: $communityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": types.ReportCommunityDocument,
    "\n  mutation JoinCommunity($communityId: ID!) {\n    joinCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n": types.JoinCommunityDocument,
    "\n  mutation LeaveCommunity($communityId: ID!) {\n    leaveCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n": types.LeaveCommunityDocument,
    "\n  query MatchCelebration($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      conversationId\n      otherProfile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": types.MatchCelebrationDocument,
    "\n  query SearchMembers($search: String, $city: String, $first: Int) {\n    searchMembers(search: $search, city: $city, first: $first) {\n      hasMore\n      nodes {\n        id\n        displayName\n        age\n        city\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": types.SearchMembersDocument,
    "\n  mutation EditMessage($messageId: ID!, $body: String!) {\n    editMessage(messageId: $messageId, body: $body) {\n      ...MessageFields\n    }\n  }\n": types.EditMessageDocument,
    "\n  mutation SetProfileLike($profileId: ID!, $liked: Boolean!) {\n    setProfileLike(profileId: $profileId, liked: $liked) {\n      id\n      likeCount\n      likedByViewer\n    }\n  }\n": types.SetProfileLikeDocument,
    "\n  query DiscoverInterests {\n    interests {\n      id\n      name\n      icon\n      category\n    }\n  }\n": types.DiscoverInterestsDocument,
    "\n  query DiscoverActivities {\n    discoverActivities(first: 3) {\n      ...ActivityCardFields\n    }\n  }\n": types.DiscoverActivitiesDocument,
    "\n  query Chemistry {\n    chemistryQueued\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n    chemistrySessions {\n      ...ChemistryFields\n    }\n  }\n": types.ChemistryDocument,
    "\n  query ChemistrySession($id: ID!) {\n    chemistrySession(id: $id) {\n      ...ChemistryFields\n    }\n  }\n": types.ChemistrySessionDocument,
    "\n  mutation StartChemistry {\n    startChemistrySession {\n      queued\n      message\n      status {\n        queued\n        paused\n        joinedAt\n        waitingSeconds\n      }\n      session {\n        id\n      }\n    }\n  }\n": types.StartChemistryDocument,
    "\n  mutation LeaveChemistryQueue {\n    leaveChemistryQueue\n  }\n": types.LeaveChemistryQueueDocument,
    "\n  mutation PauseChemistryQueue {\n    pauseChemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n": types.PauseChemistryQueueDocument,
    "\n  query ChemistryQueueStatus {\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n": types.ChemistryQueueStatusDocument,
    "\n  mutation SubmitChemistryAnswer($sessionId: ID!, $questionKey: String!, $answer: String!) {\n    submitChemistryAnswer(sessionId: $sessionId, questionKey: $questionKey, answer: $answer) {\n      ...ChemistryFields\n    }\n  }\n": types.SubmitChemistryAnswerDocument,
    "\n  mutation AdvanceChemistry($sessionId: ID!) {\n    advanceChemistryStage(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": types.AdvanceChemistryDocument,
    "\n  mutation RevealProfile($sessionId: ID!) {\n    revealProfile(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": types.RevealProfileDocument,
    "\n  mutation AcceptChemistry($sessionId: ID!) {\n    acceptChemistryConnection(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n": types.AcceptChemistryDocument,
    "\n  mutation EndChemistry($sessionId: ID!) {\n    endChemistrySession(sessionId: $sessionId)\n  }\n": types.EndChemistryDocument,
    "\n  query Gifts {\n    giftCatalogue {\n      ...GiftFields\n    }\n    myGiftInventory {\n      canClaimWeekly\n      nextClaimAt\n      weeklyAllowanceTotal\n      items {\n        quantity\n        gift {\n          ...GiftFields\n        }\n      }\n      received {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    giftHistory(first: 30) {\n      nodes {\n        id\n        message\n        direction\n        createdAt\n        gift {\n          ...GiftFields\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n": types.GiftsDocument,
    "\n  mutation ClaimWeeklyGifts {\n    claimWeeklyGifts {\n      canClaimWeekly\n      nextClaimAt\n      items {\n        quantity\n        gift {\n          id\n        }\n      }\n    }\n  }\n": types.ClaimWeeklyGiftsDocument,
    "\n  mutation SendGift($input: SendGiftInput!) {\n    sendGift(input: $input) {\n      id\n      gift {\n        id\n        name\n        icon\n        tone\n        animation\n      }\n    }\n  }\n": types.SendGiftDocument,
    "\n  query LoveDna {\n    loveDnaQuestions {\n      id\n      key\n      section\n      prompt\n      kind\n      max\n      minLabel\n      maxLabel\n      choices {\n        value\n        label\n      }\n    }\n    myLoveDnaAnswers {\n      questionId\n      value\n      values\n      scale\n    }\n    myLoveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      shareUrl\n      computedAt\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    me {\n      id\n      privacy {\n        loveDnaVisibility\n        shareLoveDnaPublicly\n      }\n      profile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": types.LoveDnaDocument,
    "\n  mutation SubmitLoveDnaAnswers($answers: [LoveDnaAnswerInput!]!) {\n    submitLoveDnaAnswers(answers: $answers) {\n      questionId\n    }\n  }\n": types.SubmitLoveDnaAnswersDocument,
    "\n  mutation CalculateLoveDna {\n    calculateLoveDna {\n      archetype\n      title\n    }\n  }\n": types.CalculateLoveDnaDocument,
    "\n  mutation UpdateLoveDnaPrivacy($visibility: SectionVisibility!, $sharePublicly: Boolean!) {\n    updateLoveDnaPrivacy(visibility: $visibility, sharePublicly: $sharePublicly) {\n      loveDnaVisibility\n      shareLoveDnaPublicly\n    }\n  }\n": types.UpdateLoveDnaPrivacyDocument,
    "\n  query PublicLoveDna($slug: String!) {\n    publicLoveDna(slug: $slug) {\n      displayName\n      avatarSeed\n      result {\n        archetype\n        title\n        tagline\n        summary\n        loveLanguages\n        dimensions {\n          key\n          label\n          score\n        }\n      }\n    }\n  }\n": types.PublicLoveDnaDocument,
    "\n  query VibeCheck {\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        category\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n    myStreaks {\n      kind\n      currentCount\n      longestCount\n      activeToday\n    }\n  }\n": types.VibeCheckDocument,
    "\n  mutation AnswerVibeCheck($questionId: ID!, $choice: VibeChoice!) {\n    answerVibeCheck(questionId: $questionId, choice: $choice) {\n      reward\n      question {\n        id\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n  }\n": types.AnswerVibeCheckDocument,
    "\n  mutation GenerateBio($input: BioSuggestionInput!) {\n    generateBioSuggestions(input: $input) {\n      suggestions\n      source\n      notice\n    }\n  }\n": types.GenerateBioDocument,
    "\n  mutation ConversationStarters($matchId: ID!, $tone: String) {\n    generateConversationStarters(matchId: $matchId, tone: $tone) {\n      suggestions\n      source\n      notice\n    }\n  }\n": types.ConversationStartersDocument,
    "\n  mutation DateIdeas($input: DateIdeasInput!) {\n    suggestDateIdeas(input: $input) {\n      suggestions\n      source\n      notice\n      verified {\n        kind\n        title\n        detail\n        link\n      }\n    }\n  }\n": types.DateIdeasDocument,
    "\n  mutation ExplainCompatibility($profileId: ID!) {\n    explainCompatibility(profileId: $profileId) {\n      suggestions\n      source\n      notice\n    }\n  }\n": types.ExplainCompatibilityDocument,
    "\n  query Cupid {\n    appConfig {\n      aiConfigured\n    }\n    me {\n      id\n      profile {\n        id\n        bio\n        city\n        displayName\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    eventCities {\n      slug\n      name\n      state\n    }\n  }\n": types.CupidDocument,
    "\n  query DoubleDates {\n    myDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      status\n      isMine\n      members {\n        status\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    discoverDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      likedByMyGroup\n      members {\n        status\n        profile {\n          id\n          displayName\n          avatarSeed\n          age\n          isPhotoVerified\n          interests {\n            id\n            name\n            icon\n          }\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    doubleDateMatches {\n      id\n      conversationId\n      createdAt\n      groups {\n        id\n        name\n      }\n    }\n    doubleDateFriendOptions {\n      id\n      displayName\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n": types.DoubleDatesDocument,
    "\n  mutation CreateDoubleDateGroup($input: CreateDoubleDateGroupInput!) {\n    createDoubleDateGroup(input: $input) {\n      id\n    }\n  }\n": types.CreateDoubleDateGroupDocument,
    "\n  mutation RespondDoubleDate($groupId: ID!, $accept: Boolean!) {\n    respondToDoubleDateInvite(groupId: $groupId, accept: $accept) {\n      id\n      status\n    }\n  }\n": types.RespondDoubleDateDocument,
    "\n  mutation LikeDoubleDateGroup($fromGroupId: ID!, $toGroupId: ID!) {\n    likeDoubleDateGroup(fromGroupId: $fromGroupId, toGroupId: $toGroupId) {\n      matched\n      match {\n        id\n        conversationId\n      }\n    }\n  }\n": types.LikeDoubleDateGroupDocument,
    "\n  mutation LeaveDoubleDateGroup($groupId: ID!) {\n    leaveDoubleDateGroup(groupId: $groupId)\n  }\n": types.LeaveDoubleDateGroupDocument,
    "\n  query MyProfile {\n    me {\n      id\n      profile {\n        ...ProfileFullFields\n      }\n      profileCompletion {\n        percent\n        missing\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n    myAchievements {\n      key\n      title\n      description\n      icon\n      progress\n      target\n      earned\n    }\n    myCompliments {\n      id\n      body\n      createdAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n  }\n": types.MyProfileDocument,
    "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...ProfileFullFields\n    }\n  }\n": types.UpdateProfileDocument,
    "\n  mutation SetIntentions($intentions: [Intention!]!, $energyLevels: [Int!]!) {\n    setIntentions(intentions: $intentions, energyLevels: $energyLevels) {\n      id\n      intentions\n      energyLevels\n    }\n  }\n": types.SetIntentionsDocument,
    "\n  mutation SetInterests($interestIds: [ID!]!) {\n    setInterests(interestIds: $interestIds) {\n      id\n      interests {\n        id\n        name\n        icon\n      }\n    }\n  }\n": types.SetInterestsDocument,
    "\n  mutation UpsertPrompts($prompts: [PromptInput!]!) {\n    upsertPrompts(prompts: $prompts) {\n      id\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n": types.UpsertPromptsDocument,
    "\n  mutation CreateUpload($input: UploadRequestInput!) {\n    createUpload(input: $input) {\n      uploadUrl\n      method\n      token\n      maxBytes\n      headers {\n        name\n        value\n      }\n    }\n  }\n": types.CreateUploadDocument,
    "\n  mutation UploadProfilePhoto($uploadToken: String!) {\n    uploadProfilePhoto(uploadToken: $uploadToken) {\n      id\n      url\n    }\n  }\n": types.UploadProfilePhotoDocument,
    "\n  mutation ReorderProfilePhotos($photoIds: [ID!]!) {\n    reorderProfilePhotos(photoIds: $photoIds) {\n      id\n      url\n    }\n  }\n": types.ReorderProfilePhotosDocument,
    "\n  mutation RemoveProfilePhoto($photoId: ID!) {\n    removeProfilePhoto(photoId: $photoId)\n  }\n": types.RemoveProfilePhotoDocument,
    "\n  mutation HideCompliment($id: ID!, $report: Boolean) {\n    hideCompliment(id: $id, report: $report)\n  }\n": types.HideComplimentDocument,
    "\n  mutation SendCompliment($profileId: ID!, $body: String!) {\n    sendCompliment(profileId: $profileId, body: $body)\n  }\n": types.SendComplimentDocument,
    "\n  query Premium {\n    appConfig {\n      paymentsConfigured\n    }\n    subscriptionPlans {\n      id\n      code\n      name\n      description\n      priceLabel\n      features\n      purchasable\n    }\n    subscriptionStatus {\n      status\n      isPaid\n      currentPeriodEnd\n      plan {\n        id\n        code\n        name\n      }\n    }\n    paymentHistory {\n      id\n      reference\n      amountLabel\n      status\n      planName\n      createdAt\n    }\n  }\n": types.PremiumDocument,
    "\n  mutation VerifyPayment($reference: String!) {\n    verifyPayment(reference: $reference)\n  }\n": types.VerifyPaymentDocument,
    "\n  mutation CreateCheckout($planCode: PlanCode!) {\n    createCheckout(planCode: $planCode) {\n      authorizationUrl\n      reference\n    }\n  }\n": types.CreateCheckoutDocument,
    "\n  query ProfileBoost {\n    profileBoost {\n      key\n      area\n      title\n      detail\n      href\n      done\n    }\n  }\n": types.ProfileBoostDocument,
    "\n  fragment PublicEventCardFields on PublicEvent {\n    id\n    title\n    imageUrl\n    startsAt\n    endsAt\n    city\n    state\n    venueName\n    areaLabel\n    isFree\n    priceLabel\n    eventUrl\n    ticketUrl\n    organiserName\n    sourceLabel\n    planCount\n    category {\n      id\n      name\n      icon\n      tone\n    }\n  }\n": types.PublicEventCardFieldsFragmentDoc,
    "\n  query PublicEvents($filter: PublicEventFilter, $after: String) {\n    publicEvents(filter: $filter, first: 12, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.PublicEventsDocument,
    "\n  query EventCities {\n    eventCities {\n      slug\n      name\n      state\n      active\n      upcomingCount\n    }\n  }\n": types.EventCitiesDocument,
    "\n  query PublicEventDetail($id: ID!) {\n    publicEvent(id: $id) {\n      ...PublicEventCardFields\n      description\n      status\n      hidden\n      plans {\n        ...ActivityCardFields\n      }\n    }\n  }\n": types.PublicEventDetailDocument,
    "\n  mutation SetActivityImage($activityId: ID!, $uploadToken: String!) {\n    setActivityImage(activityId: $activityId, uploadToken: $uploadToken) {\n      id\n      imageUrl\n    }\n  }\n": types.SetActivityImageDocument,
    "\n  mutation RemoveActivityImage($activityId: ID!) {\n    removeActivityImage(activityId: $activityId) {\n      id\n      imageUrl\n    }\n  }\n": types.RemoveActivityImageDocument,
    "\n  query AdminEventsPage($after: String) {\n    me {\n      id\n      role\n    }\n    adminEventSyncStatus {\n      total\n      hidden\n      addedByStaff\n      providers {\n        name\n        label\n        configured\n        help\n        lastRunAt\n        lastOk\n        lastError\n        lastUpserted\n      }\n    }\n    adminEventCities {\n      slug\n      name\n      state\n      active\n    }\n    adminExternalEvents(first: 30, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n        hidden\n        status\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    activityCategories {\n      id\n      name\n    }\n  }\n": types.AdminEventsPageDocument,
    "\n  mutation AdminCreateExternalEvent($input: AdminEventInput!) {\n    adminCreateExternalEvent(input: $input) {\n      id\n    }\n  }\n": types.AdminCreateExternalEventDocument,
    "\n  mutation AdminSetEventHidden($id: ID!, $hidden: Boolean!, $reason: String) {\n    adminSetEventHidden(id: $id, hidden: $hidden, reason: $reason) {\n      id\n      hidden\n    }\n  }\n": types.AdminSetEventHiddenDocument,
    "\n  mutation AdminRunEventSync($everyState: Boolean) {\n    adminRunEventSync(everyState: $everyState)\n  }\n": types.AdminRunEventSyncDocument,
    "\n  mutation AdminAddEventCity($name: String!, $state: String) {\n    adminAddEventCity(name: $name, state: $state) {\n      slug\n    }\n  }\n": types.AdminAddEventCityDocument,
    "\n  mutation AdminSetEventCityActive($slug: String!, $active: Boolean!) {\n    adminSetEventCityActive(slug: $slug, active: $active) {\n      slug\n      active\n    }\n  }\n": types.AdminSetEventCityActiveDocument,
    "\n  query Owambe {\n    owambe {\n      live\n      startsAt\n      endsAt\n      bonusAmount\n      canClaimBonus\n    }\n  }\n": types.OwambeDocument,
    "\n  mutation ClaimOwambeBonus {\n    claimOwambeBonus\n  }\n": types.ClaimOwambeBonusDocument,
    "\n  query GoldenHour {\n    goldenHour {\n      revealed\n      revealAt\n      closesAt\n    }\n  }\n": types.GoldenHourDocument,
    "\n  query Shop {\n    mySoftCash {\n      balance\n    }\n    shopItems {\n      key\n      name\n      description\n      priceKobo\n      priceLabel\n      purchasable\n      owned\n      equipped\n    }\n  }\n": types.ShopDocument,
    "\n  mutation BuyShopItem($key: String!) {\n    buyShopItem(key: $key) {\n      authorizationUrl\n      reference\n    }\n  }\n": types.BuyShopItemDocument,
    "\n  mutation EquipShopItem($key: String) {\n    equipShopItem(key: $key)\n  }\n": types.EquipShopItemDocument,
    "\n  query WeeklyWrapped {\n    weeklyWrapped {\n      name\n      streak\n      likesReceived\n      matchesMade\n      messagesSent\n      vibeAnswers\n      giftsReceived\n      dashedOut\n      dashedIn\n      title\n    }\n  }\n": types.WeeklyWrappedDocument,
    "\n  query DateSpots($city: String) {\n    dateSpots(city: $city) {\n      name\n      area\n      kind\n      note\n    }\n  }\n": types.DateSpotsDocument,
    "\n  query DateBet($matchId: ID!) {\n    dateBet(matchId: $matchId) {\n      id\n      matchId\n      amount\n      status\n      proposedByMe\n      iPaid\n    }\n  }\n": types.DateBetDocument,
    "\n  mutation ProposeDateBet($matchId: ID!, $amount: Float!) {\n    proposeDateBet(matchId: $matchId, amount: $amount) {\n      id\n      status\n    }\n  }\n": types.ProposeDateBetDocument,
    "\n  mutation AnswerDateBet($id: ID!, $accept: Boolean!) {\n    answerDateBet(id: $id, accept: $accept) {\n      id\n      status\n      iPaid\n    }\n  }\n": types.AnswerDateBetDocument,
    "\n  mutation WriteVouch($subjectId: ID!, $body: String!) {\n    writeVouch(subjectId: $subjectId, body: $body) {\n      id\n    }\n  }\n": types.WriteVouchDocument,
    "\n  mutation RemoveVouch($id: ID!) {\n    removeVouch(id: $id)\n  }\n": types.RemoveVouchDocument,
    "\n  mutation SetMood($mood: String) {\n    setMood(mood: $mood)\n  }\n": types.SetMoodDocument,
    "\n  mutation SetSlowReveal($matchId: ID!, $enabled: Boolean!) {\n    setSlowReveal(matchId: $matchId, enabled: $enabled)\n  }\n": types.SetSlowRevealDocument,
    "\n  mutation SaveVoiceIntro($uploadToken: String!) {\n    saveVoiceIntro(uploadToken: $uploadToken)\n  }\n": types.SaveVoiceIntroDocument,
    "\n  mutation RemoveVoiceIntro {\n    removeVoiceIntro\n  }\n": types.RemoveVoiceIntroDocument,
    "\n  fragment TwoTruthsFields on TwoTruthsGame {\n    id\n    authorName\n    authorIsMe\n    statements\n    done\n    lieIndex\n    myGuess\n    guessedRight\n  }\n": types.TwoTruthsFieldsFragmentDoc,
    "\n  mutation StartTwoTruths($conversationId: ID!, $statements: [String!]!, $lieIndex: Int!) {\n    startTwoTruths(conversationId: $conversationId, statements: $statements, lieIndex: $lieIndex) {\n      ...TwoTruthsFields\n    }\n  }\n": types.StartTwoTruthsDocument,
    "\n  mutation GuessTwoTruths($id: ID!, $guess: Int!) {\n    guessTwoTruths(id: $id, guess: $guess) {\n      ...TwoTruthsFields\n    }\n  }\n": types.GuessTwoTruthsDocument,
    "\n  mutation SaveCoverPhoto($uploadToken: String!) {\n    saveCoverPhoto(uploadToken: $uploadToken)\n  }\n": types.SaveCoverPhotoDocument,
    "\n  mutation RemoveCoverPhoto {\n    removeCoverPhoto\n  }\n": types.RemoveCoverPhotoDocument,
    "\n  fragment ProfileCardFields on Profile {\n    id\n    displayName\n    age\n    city\n    avatarSeed\n    isPhotoVerified\n    intentions\n    energyLevels\n    datingEnabled\n    friendshipEnabled\n    lastActiveLabel\n    mood\n    frame\n    photos {\n      id\n      url\n      avatarSeed\n    }\n  }\n": types.ProfileCardFieldsFragmentDoc,
    "\n  fragment ProfileFullFields on Profile {\n    ...ProfileCardFields\n    voiceIntroUrl\n    coverUrl\n    vouchCount\n    vouches {\n      id\n      body\n      createdAt\n      author {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    softCashReceived\n    softCashTitle\n    bio\n    gender\n    genderLabel\n    pronouns\n    occupation\n    education\n    countryCode\n    energyLevels\n    currentMode\n    communicationStyle\n    loveLanguages\n    coreValues\n    favouriteActivities\n    isMe\n    interests {\n      id\n      slug\n      name\n      icon\n      category\n    }\n    lifestyle {\n      key\n      value\n    }\n    prompts {\n      key\n      prompt\n      answer\n    }\n    badges {\n      key\n      title\n    }\n    loveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    likeCount\n    likedByViewer\n    giftsReceivedCount\n    relationship {\n      likedByMe\n      likesMe\n      matchId\n      matchMode\n      conversationId\n      blockedByMe\n    }\n  }\n": types.ProfileFullFieldsFragmentDoc,
    "\n  fragment ViewerFields on Viewer {\n    id\n    email\n    emailVerified\n    phone\n    phoneVerified\n    role\n    status\n    statusReason\n    suspendedUntil\n    onboardingCompleted\n    deletionRequestedAt\n    profile {\n      ...ProfileCardFields\n      currentMode\n      countryCode\n    }\n  }\n": types.ViewerFieldsFragmentDoc,
    "\n  fragment DiscoveryCardFields on DiscoveryCard {\n    mode\n    availableModes\n    strength\n    reasons {\n      kind\n      label\n    }\n    sharedInterests {\n      id\n      name\n      icon\n    }\n    profile {\n      ...ProfileCardFields\n      bio\n      occupation\n      energyLevels\n      interests {\n        id\n        name\n        icon\n      }\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n": types.DiscoveryCardFieldsFragmentDoc,
    "\n  fragment MessageFields on Message {\n    id\n    conversationId\n    senderId\n    isMine\n    kind\n    body\n    mediaUrl\n    safetyTip\n    createdAt\n    edited\n    editedAt\n    replyTo {\n      id\n      senderName\n      isMine\n      preview\n      deleted\n    }\n    deleted\n    readByOthers\n    gift {\n      slug\n      name\n      emoji\n    }\n    sender {\n      id\n      displayName\n      isPhotoVerified\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n": types.MessageFieldsFragmentDoc,
    "\n  fragment ActivityCardFields on Activity {\n    id\n    title\n    startsAt\n    endsAt\n    areaLabel\n    city\n    maxParticipants\n    participantCount\n    spotsLeft\n    imageUrl\n    externalEvent {\n      id\n      title\n    }\n    intention\n    status\n    isHost\n    isParticipant\n    myRequestStatus\n    pendingRequests {\n      id\n    }\n    category {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    host {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n": types.ActivityCardFieldsFragmentDoc,
    "\n  fragment GiftFields on Gift {\n    id\n    slug\n    name\n    description\n    category\n    isPremium\n    priceLabel\n    romantic\n    audience\n    icon\n    tone\n    animation\n    weeklyAllowance\n    available\n    availabilityNote\n  }\n": types.GiftFieldsFragmentDoc,
    "\n  fragment JourneyFields on ConnectionJourney {\n    matchId\n    mode\n    stage\n    stageKey\n    paused\n    hiddenByMe\n    relationshipStatus\n    proposedStatus\n    proposedByMe\n    availableStatuses\n    anniversaryOn\n    remindersEnabled\n    suggestions\n    stages {\n      stage\n      key\n      title\n      description\n      reached\n    }\n    milestones {\n      key\n      title\n      description\n      kind\n      achieved\n      achievedAt\n      confirmedByMe\n      confirmedByThem\n    }\n  }\n": types.JourneyFieldsFragmentDoc,
    "\n  fragment ChemistryFields on ChemistrySession {\n    id\n    stage\n    stageNumber\n    iAdvanced\n    partnerAdvanced\n    iRevealed\n    partnerRevealed\n    iAccepted\n    partnerAccepted\n    matchId\n    matchingAnswers\n    createdAt\n    updatedAt\n    partner {\n      alias\n      avatarSeed\n      revealed\n      sharedInterestCount\n      profile {\n        ...ProfileCardFields\n        bio\n      }\n    }\n    prompts {\n      key\n      prompt\n      kind\n      options\n      optional\n      myAnswer\n      partnerAnswer\n      partnerAnswered\n    }\n    history {\n      key\n      prompt\n      myAnswer\n      partnerAnswer\n    }\n  }\n": types.ChemistryFieldsFragmentDoc,
    "\n  fragment NotificationFields on Notification {\n    id\n    kind\n    title\n    body\n    link\n    readAt\n    createdAt\n  }\n": types.NotificationFieldsFragmentDoc,
    "\n  fragment ChallengeRunFields on ChallengeRun {\n    id\n    matchId\n    startedByMe\n    iCompleted\n    partnerCompleted\n    completedAt\n    createdAt\n    myAnswers {\n      key\n      answer\n    }\n    partnerAnswers {\n      key\n      answer\n    }\n    challenge {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n      questions {\n        key\n        prompt\n        kind\n        options\n      }\n    }\n  }\n": types.ChallengeRunFieldsFragmentDoc,
    "\n  query PushPublicKey {\n    pushPublicKey\n  }\n": types.PushPublicKeyDocument,
    "\n  mutation SavePushSubscription($input: PushSubscriptionInput!) {\n    savePushSubscription(input: $input)\n  }\n": types.SavePushSubscriptionDocument,
    "\n  mutation RemovePushSubscription($endpoint: String!) {\n    removePushSubscription(endpoint: $endpoint)\n  }\n": types.RemovePushSubscriptionDocument,
    "\n  mutation SendTestPush {\n    sendTestPush\n  }\n": types.SendTestPushDocument,
    "\n  query MySoftCash {\n    mySoftCash {\n      welcomeSeen\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      minimumSend\n      dailyCapPerPerson\n      nextRefillAt\n    }\n  }\n": types.MySoftCashDocument,
    "\n  query SoftCashPage {\n    mySoftCash {\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      nextRefillAt\n    }\n    mySoftCashRequests {\n      id\n      amount\n      note\n      createdAt\n      from {\n        id\n        gender\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCashHistory {\n      id\n      direction\n      amount\n      style\n      note\n      createdAt\n      counterpart {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    generous: softCashLeaderboard(board: GENEROUS) {\n      ...SoftCashRankingFields\n    }\n    adored: softCashLeaderboard(board: ADORED) {\n      ...SoftCashRankingFields\n    }\n  }\n": types.SoftCashPageDocument,
    "\n  fragment SoftCashRankingFields on SoftCashRanking {\n    rank\n    amount\n    title\n    profile {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n": types.SoftCashRankingFieldsFragmentDoc,
    "\n  query SoftCashPeople($search: String) {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          isPhotoVerified\n          city\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    searchMembers(search: $search, first: 30) {\n      nodes {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        city\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n": types.SoftCashPeopleDocument,
    "\n  mutation RequestSoftCash($targetId: ID!, $amount: Float!, $note: String) {\n    requestSoftCash(targetId: $targetId, amount: $amount, note: $note)\n  }\n": types.RequestSoftCashDocument,
    "\n  mutation AnswerSoftCashRequest($id: ID!, $accept: Boolean!) {\n    answerSoftCashRequest(id: $id, accept: $accept) {\n      balance\n    }\n  }\n": types.AnswerSoftCashRequestDocument,
    "\n  mutation MarkSoftCashWelcomeSeen {\n    markSoftCashWelcomeSeen\n  }\n": types.MarkSoftCashWelcomeSeenDocument,
    "\n  mutation SendSoftCash($recipientId: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) {\n    sendSoftCash(recipientId: $recipientId, amount: $amount, style: $style, note: $note) {\n      balance\n      totalSent\n      title\n    }\n  }\n": types.SendSoftCashDocument,
    "\n  query Settings {\n    me {\n      ...ViewerFields\n      emailNotifications\n      privacy {\n        profileVisibility\n        showAge\n        showCity\n        vibeAnswersVisibility\n        loveDnaVisibility\n        allowGiftsFrom\n        allowCompliments\n        streaksEnabled\n        readReceipts\n        showOnlineStatus\n        shareLoveDnaPublicly\n        analyticsConsent\n      }\n      preferences {\n        mode\n        discoverable\n        minAge\n        maxAge\n        genders\n        maxDistanceKm\n        sameCountryOnly\n        acceptableIntentions\n      }\n      profile {\n        id\n        intentions\n        energyLevels\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n    blockedUsers {\n      userId\n      displayName\n      avatarSeed\n      blockedAt\n    }\n    myReports {\n      id\n      targetKind\n      reason\n      status\n      createdAt\n    }\n    safetyCheckins {\n      id\n      label\n      checkInAt\n      status\n      trustedContactName\n      hasTrustedContactEmail\n      confirmedAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n    safetyTips\n  }\n": types.SettingsDocument,
    "\n  mutation SetEmailNotifications($enabled: Boolean!) {\n    setEmailNotifications(enabled: $enabled)\n  }\n": types.SetEmailNotificationsDocument,
    "\n  mutation UpdatePrivacy($input: PrivacySettingsInput!) {\n    updatePrivacySettings(input: $input) {\n      profileVisibility\n      showAge\n      showCity\n      vibeAnswersVisibility\n      loveDnaVisibility\n      allowGiftsFrom\n      allowCompliments\n      streaksEnabled\n      readReceipts\n      showOnlineStatus\n      shareLoveDnaPublicly\n      analyticsConsent\n    }\n  }\n": types.UpdatePrivacyDocument,
    "\n  mutation UpdatePreferences($input: DiscoveryPreferencesInput!) {\n    updateDatingPreferences(input: $input) {\n      mode\n      discoverable\n      minAge\n      maxAge\n      genders\n      maxDistanceKm\n      sameCountryOnly\n      acceptableIntentions\n    }\n  }\n": types.UpdatePreferencesDocument,
    "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n": types.BlockUserDocument,
    "\n  mutation UnblockUser($userId: ID!) {\n    unblockUser(userId: $userId)\n  }\n": types.UnblockUserDocument,
    "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input) {\n      id\n      status\n    }\n  }\n": types.ReportUserDocument,
    "\n  mutation ReportActivity($activityId: ID!, $reason: ReportReason!, $details: String) {\n    reportActivity(activityId: $activityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": types.ReportActivityDocument,
    "\n  mutation ReportMessage($messageId: ID!, $reason: ReportReason!, $details: String) {\n    reportMessage(messageId: $messageId, reason: $reason, details: $details) {\n      id\n    }\n  }\n": types.ReportMessageDocument,
    "\n  mutation DeleteAccount($confirmation: String!) {\n    deleteAccount(confirmation: $confirmation)\n  }\n": types.DeleteAccountDocument,
    "\n  mutation ScheduleCheckin($input: SafetyCheckinInput!) {\n    scheduleSafetyCheckin(input: $input) {\n      id\n    }\n  }\n": types.ScheduleCheckinDocument,
    "\n  mutation ConfirmCheckin($id: ID!) {\n    confirmSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n": types.ConfirmCheckinDocument,
    "\n  mutation CancelCheckin($id: ID!) {\n    cancelSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n": types.CancelCheckinDocument,
    "\n  mutation RequestPhotoVerification {\n    requestPhotoVerification {\n      status\n      poseHint\n    }\n  }\n": types.RequestPhotoVerificationDocument,
    "\n  mutation SubmitPhotoVerification($uploadToken: String!) {\n    submitPhotoVerification(uploadToken: $uploadToken) {\n      status\n      poseHint\n    }\n  }\n": types.SubmitPhotoVerificationDocument,
    "\n  query AdminDashboard {\n    me {\n      id\n      role\n    }\n    adminStats {\n      totalUsers\n      activeUsers7d\n      newUsers7d\n      photoVerifiedUsers\n      pendingVerifications\n      openReports\n      openActivityReports\n      suspendedUsers\n      bannedUsers\n      giftsSent7d\n      activeSubscriptions\n      matches7d\n      messages7d\n      signupsByDay {\n        date\n        count\n      }\n    }\n  }\n": types.AdminDashboardDocument,
    "\n  query AdminFinance {\n    adminGiftOverview {\n      totalSent\n      sent7d\n      topGifts {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    adminSubscriptionOverview {\n      paymentsConfigured\n      paymentsSucceeded30d\n      revenueKobo30d\n      activeByPlan {\n        plan\n        count\n      }\n    }\n  }\n": types.AdminFinanceDocument,
    "\n  fragment AdminUserFields on AdminUserSummary {\n    id\n    displayName\n    email\n    role\n    status\n    statusReason\n    photoVerified\n    reportsAgainst\n    createdAt\n    lastActiveAt\n    photoStrikes\n  }\n": types.AdminUserFieldsFragmentDoc,
    "\n  query ModerationQueue($status: ReportStatus, $after: String) {\n    moderationQueue(status: $status, first: 20, after: $after) {\n      nodes {\n        id\n        targetKind\n        targetId\n        reason\n        details\n        status\n        createdAt\n        resolutionNote\n        contentPreview\n        priorReportsAgainstTarget\n        reporter {\n          ...AdminUserFields\n        }\n        targetUser {\n          ...AdminUserFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.ModerationQueueDocument,
    "\n  mutation ReviewReport($reportId: ID!, $decision: ReportDecision!, $note: String!, $suspendDays: Int) {\n    reviewReport(reportId: $reportId, decision: $decision, note: $note, suspendDays: $suspendDays) {\n      id\n      status\n    }\n  }\n": types.ReviewReportDocument,
    "\n  query AdminUsers($search: String, $status: AccountStatus, $after: String) {\n    me {\n      id\n      role\n    }\n    adminUsers(search: $search, status: $status, first: 25, after: $after) {\n      nodes {\n        ...AdminUserFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.AdminUsersDocument,
    "\n  mutation SuspendUser($userId: ID!, $days: Int!, $reason: String!) {\n    suspendUser(userId: $userId, days: $days, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": types.SuspendUserDocument,
    "\n  mutation BanUser($userId: ID!, $reason: String!) {\n    banUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": types.BanUserDocument,
    "\n  mutation RestoreUser($userId: ID!, $reason: String!) {\n    restoreUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": types.RestoreUserDocument,
    "\n  mutation SetUserRole($userId: ID!, $role: UserRole!, $reason: String!) {\n    setUserRole(userId: $userId, role: $role, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n": types.SetUserRoleDocument,
    "\n  query VerificationQueue {\n    verificationQueue {\n      id\n      kind\n      status\n      priority\n      poseHint\n      evidenceUrl\n      evidenceSeed\n      createdAt\n      user {\n        ...AdminUserFields\n      }\n    }\n  }\n": types.VerificationQueueDocument,
    "\n  mutation ReviewVerification($recordId: ID!, $approve: Boolean!, $note: String!) {\n    reviewVerification(recordId: $recordId, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n": types.ReviewVerificationDocument,
    "\n  query AuditLogs($after: String) {\n    auditLogs(first: 40, after: $after) {\n      nodes {\n        id\n        action\n        targetType\n        targetId\n        metadata\n        createdAt\n        actor {\n          id\n          displayName\n          role\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.AuditLogsDocument,
    "\n  query AdminContent {\n    adminActivities {\n      id\n      title\n      description\n      city\n      status\n      startsAt\n      participantCount\n      host {\n        ...AdminUserFields\n      }\n    }\n    adminCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      createdAt\n      creator {\n        ...AdminUserFields\n      }\n    }\n    adminPhotoAlbums {\n      user {\n        ...AdminUserFields\n      }\n      strikes\n      photos {\n        id\n        url\n        createdAt\n      }\n    }\n  }\n": types.AdminContentDocument,
    "\n  query AdminAttention {\n    adminAttention {\n      pendingVerifications\n      openReports\n    }\n  }\n": types.AdminAttentionDocument,
    "\n  query MyPhotoStrikes {\n    myPhotoStrikes {\n      count\n      limit\n      items {\n        id\n        label\n        note\n        createdAt\n      }\n    }\n  }\n": types.MyPhotoStrikesDocument,
    "\n  mutation AdminRemoveActivity($activityId: ID!, $reason: String!) {\n    adminRemoveActivity(activityId: $activityId, reason: $reason)\n  }\n": types.AdminRemoveActivityDocument,
    "\n  mutation AdminDeleteCommunity($communityId: ID!, $reason: String!) {\n    adminDeleteCommunity(communityId: $communityId, reason: $reason)\n  }\n": types.AdminDeleteCommunityDocument,
    "\n  mutation AdminRemovePhoto($photoId: ID!, $category: PhotoRemovalCategory!, $note: String, $countsAsStrike: Boolean!) {\n    adminRemovePhoto(photoId: $photoId, category: $category, note: $note, countsAsStrike: $countsAsStrike) {\n      strikes\n      strikeLimit\n      banned\n    }\n  }\n": types.AdminRemovePhotoDocument,
    "\n  mutation AdminDeleteUser($userId: ID!, $reason: String!) {\n    adminDeleteUser(userId: $userId, reason: $reason)\n  }\n": types.AdminDeleteUserDocument,
    "\n  mutation AdminSendAnnouncement($title: String!, $body: String!) {\n    adminSendAnnouncement(title: $title, body: $body)\n  }\n": types.AdminSendAnnouncementDocument,
    "\n  query MyDataExport {\n    myDataExport\n  }\n": types.MyDataExportDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AppShell {\n    me {\n      ...ViewerFields\n    }\n    appConfig {\n      authProvider\n      aiConfigured\n      paymentsConfigured\n      emailConfigured\n      smsConfigured\n      googleConfigured\n    }\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n"): (typeof documents)["\n  query AppShell {\n    me {\n      ...ViewerFields\n    }\n    appConfig {\n      authProvider\n      aiConfigured\n      paymentsConfigured\n      emailConfigured\n      smsConfigured\n      googleConfigured\n    }\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AppConfig {\n    appConfig {\n      authProvider\n      emailConfigured\n      googleConfigured\n    }\n  }\n"): (typeof documents)["\n  query AppConfig {\n    appConfig {\n      authProvider\n      emailConfigured\n      googleConfigured\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PendingGoogleSignup {\n    pendingGoogleSignup {\n      email\n      name\n    }\n  }\n"): (typeof documents)["\n  query PendingGoogleSignup {\n    pendingGoogleSignup {\n      email\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteGoogleSignup($input: GoogleSignupInput!) {\n    completeGoogleSignup(input: $input) {\n      viewer {\n        id\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteGoogleSignup($input: GoogleSignupInput!) {\n    completeGoogleSignup(input: $input) {\n      viewer {\n        id\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Register($input: RegisterInput!) {\n    register(input: $input) {\n      requiresEmailConfirmation\n      viewer {\n        id\n        onboardingCompleted\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Register($input: RegisterInput!) {\n    register(input: $input) {\n      requiresEmailConfirmation\n      viewer {\n        id\n        onboardingCompleted\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      viewer {\n        id\n        onboardingCompleted\n        role\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      viewer {\n        id\n        onboardingCompleted\n        role\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Logout {\n    logout\n  }\n"): (typeof documents)["\n  mutation Logout {\n    logout\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPasswordReset($email: String!) {\n    requestPasswordReset(email: $email) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"): (typeof documents)["\n  mutation RequestPasswordReset($email: String!) {\n    requestPasswordReset(email: $email) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n"): (typeof documents)["\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyEmail($token: String!) {\n    verifyEmail(token: $token) {\n      id\n      emailVerified\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyEmail($token: String!) {\n    verifyEmail(token: $token) {\n      id\n      emailVerified\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestEmailVerification {\n    requestEmailVerification {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"): (typeof documents)["\n  mutation RequestEmailVerification {\n    requestEmailVerification {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPhoneVerification($phone: String!) {\n    requestPhoneVerification(phone: $phone) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"): (typeof documents)["\n  mutation RequestPhoneVerification($phone: String!) {\n    requestPhoneVerification(phone: $phone) {\n      delivered\n      deliveryConfigured\n      message\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyPhone($code: String!) {\n    verifyPhone(code: $code) {\n      id\n      phone\n      phoneVerified\n    }\n  }\n"): (typeof documents)["\n  mutation VerifyPhone($code: String!) {\n    verifyPhone(code: $code) {\n      id\n      phone\n      phoneVerified\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Onboarding {\n    me {\n      ...ViewerFields\n      profile {\n        id\n        displayName\n        city\n        gender\n        bio\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n  }\n"): (typeof documents)["\n  query Onboarding {\n    me {\n      ...ViewerFields\n      profile {\n        id\n        displayName\n        city\n        gender\n        bio\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteOnboarding($input: OnboardingInput!) {\n    completeOnboarding(input: $input) {\n      id\n      onboardingCompleted\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteOnboarding($input: OnboardingInput!) {\n    completeOnboarding(input: $input) {\n      id\n      onboardingCompleted\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SwitchMode($mode: DiscoveryMode!) {\n    switchMode(mode: $mode) {\n      id\n      profile {\n        id\n        currentMode\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SwitchMode($mode: DiscoveryMode!) {\n    switchMode(mode: $mode) {\n      id\n      profile {\n        id\n        currentMode\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Home {\n    me {\n      id\n      emailVerified\n      profileCompletion {\n        percent\n        missing\n      }\n      profile {\n        id\n        displayName\n        currentMode\n        intentions\n        isPhotoVerified\n        avatarSeed\n        mood\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCash {\n      balance\n      title\n    }\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        myChoice\n        stats {\n          percentA\n          percentB\n          totalAnswers\n        }\n      }\n      streak {\n        currentCount\n        activeToday\n      }\n    }\n    dailyConnection {\n      ...DiscoveryCardFields\n    }\n    discoverActivities(first: 4) {\n      ...ActivityCardFields\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    myMatches(first: 8) {\n      nodes {\n        id\n        mode\n        createdAt\n        unreadCount\n        conversationId\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n        }\n      }\n    }\n    myGiftInventory {\n      canClaimWeekly\n      weeklyAllowanceTotal\n    }\n    giftHistory(direction: RECEIVED, first: 3) {\n      nodes {\n        id\n        message\n        createdAt\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    unreadCounts {\n      activityRequests\n      messages\n      likes\n      notifications\n    }\n  }\n"): (typeof documents)["\n  query Home {\n    me {\n      id\n      emailVerified\n      profileCompletion {\n        percent\n        missing\n      }\n      profile {\n        id\n        displayName\n        currentMode\n        intentions\n        isPhotoVerified\n        avatarSeed\n        mood\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCash {\n      balance\n      title\n    }\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        myChoice\n        stats {\n          percentA\n          percentB\n          totalAnswers\n        }\n      }\n      streak {\n        currentCount\n        activeToday\n      }\n    }\n    dailyConnection {\n      ...DiscoveryCardFields\n    }\n    discoverActivities(first: 4) {\n      ...ActivityCardFields\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    myMatches(first: 8) {\n      nodes {\n        id\n        mode\n        createdAt\n        unreadCount\n        conversationId\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n        }\n      }\n    }\n    myGiftInventory {\n      canClaimWeekly\n      weeklyAllowanceTotal\n    }\n    giftHistory(direction: RECEIVED, first: 3) {\n      nodes {\n        id\n        message\n        createdAt\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    unreadCounts {\n      activityRequests\n      messages\n      likes\n      notifications\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Notifications($after: String) {\n    notifications(first: 30, after: $after) {\n      nodes {\n        ...NotificationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Notifications($after: String) {\n    notifications(first: 30, after: $after) {\n      nodes {\n        ...NotificationFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkNotificationRead($id: ID) {\n    markNotificationRead(id: $id)\n  }\n"): (typeof documents)["\n  mutation MarkNotificationRead($id: ID) {\n    markNotificationRead(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription NotificationReceived {\n    notificationReceived {\n      ...NotificationFields\n    }\n  }\n"): (typeof documents)["\n  subscription NotificationReceived {\n    notificationReceived {\n      ...NotificationFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query UnreadCounts {\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n"): (typeof documents)["\n  query UnreadCounts {\n    unreadCounts {\n      activityRequests\n      notifications\n      messages\n      likes\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Discover($mode: DiscoveryMode, $limit: Int, $filters: DiscoveryFilters) {\n    discoverProfiles(mode: $mode, limit: $limit, filters: $filters) {\n      mode\n      poolExhausted\n      notice\n      cards {\n        ...DiscoveryCardFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query Discover($mode: DiscoveryMode, $limit: Int, $filters: DiscoveryFilters) {\n    discoverProfiles(mode: $mode, limit: $limit, filters: $filters) {\n      mode\n      poolExhausted\n      notice\n      cards {\n        ...DiscoveryCardFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendLike($input: SendLikeInput!) {\n    sendLike(input: $input) {\n      isNewMatch\n      like {\n        id\n        mode\n      }\n      match {\n        id\n        mode\n        conversationId\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SendLike($input: SendLikeInput!) {\n    sendLike(input: $input) {\n      isNewMatch\n      like {\n        id\n        mode\n      }\n      match {\n        id\n        mode\n        conversationId\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation PassProfile($profileId: ID!, $mode: ConnectionMode!) {\n    passProfile(profileId: $profileId, mode: $mode)\n  }\n"): (typeof documents)["\n  mutation PassProfile($profileId: ID!, $mode: ConnectionMode!) {\n    passProfile(profileId: $profileId, mode: $mode)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UndoLike($profileId: ID!, $mode: ConnectionMode!) {\n    undoLike(profileId: $profileId, mode: $mode)\n  }\n"): (typeof documents)["\n  mutation UndoLike($profileId: ID!, $mode: ConnectionMode!) {\n    undoLike(profileId: $profileId, mode: $mode)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Compatibility($profileId: ID!, $mode: ConnectionMode) {\n    compatibilityExplanation(profileId: $profileId, mode: $mode) {\n      mode\n      intentionCompatible\n      intentionAlignment\n      highlights\n      differences\n      disclaimer\n      sharedInterests {\n        id\n        name\n        icon\n      }\n    }\n  }\n"): (typeof documents)["\n  query Compatibility($profileId: ID!, $mode: ConnectionMode) {\n    compatibilityExplanation(profileId: $profileId, mode: $mode) {\n      mode\n      intentionCompatible\n      intentionAlignment\n      highlights\n      differences\n      disclaimer\n      sharedInterests {\n        id\n        name\n        icon\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Profile($id: ID!) {\n    profile(id: $id) {\n      ...ProfileFullFields\n      vibeAnswers(limit: 6) {\n        choice\n        answeredOn\n        question {\n          id\n          prompt\n          optionA\n          optionB\n          myChoice\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Profile($id: ID!) {\n    profile(id: $id) {\n      ...ProfileFullFields\n      vibeAnswers(limit: 6) {\n        choice\n        answeredOn\n        question {\n          id\n          prompt\n          optionA\n          optionB\n          myChoice\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Matches {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        source\n        createdAt\n        unreadCount\n        conversationId\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n        }\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n          relationshipStatus\n        }\n      }\n    }\n    received: myLikes(direction: RECEIVED, first: 50) {\n      nodes {\n        id\n        mode\n        comment\n        createdAt\n        profile {\n          ...ProfileCardFields\n          bio\n        }\n      }\n    }\n    sent: myLikes(direction: SENT, first: 50) {\n      nodes {\n        id\n        mode\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Matches {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        source\n        createdAt\n        unreadCount\n        conversationId\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n        }\n        otherProfile {\n          ...ProfileCardFields\n        }\n        journey {\n          stage\n          stageKey\n          hiddenByMe\n          relationshipStatus\n        }\n      }\n    }\n    received: myLikes(direction: RECEIVED, first: 50) {\n      nodes {\n        id\n        mode\n        comment\n        createdAt\n        profile {\n          ...ProfileCardFields\n          bio\n        }\n      }\n    }\n    sent: myLikes(direction: SENT, first: 50) {\n      nodes {\n        id\n        mode\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MatchDetail($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      source\n      createdAt\n      endedAt\n      conversationId\n      otherProfile {\n        ...ProfileFullFields\n      }\n      journey {\n        ...JourneyFields\n      }\n    }\n    challengeRuns(matchId: $id) {\n      ...ChallengeRunFields\n    }\n    challenges {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n    }\n  }\n"): (typeof documents)["\n  query MatchDetail($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      source\n      createdAt\n      endedAt\n      conversationId\n      otherProfile {\n        ...ProfileFullFields\n      }\n      journey {\n        ...JourneyFields\n      }\n    }\n    challengeRuns(matchId: $id) {\n      ...ChallengeRunFields\n    }\n    challenges {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Unmatch($matchId: ID!, $reason: String) {\n    unmatch(matchId: $matchId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation Unmatch($matchId: ID!, $reason: String) {\n    unmatch(matchId: $matchId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmMilestone($matchId: ID!, $key: MutualMilestoneKey!, $confirmed: Boolean!) {\n    confirmMilestone(matchId: $matchId, key: $key, confirmed: $confirmed) {\n      ...JourneyFields\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmMilestone($matchId: ID!, $key: MutualMilestoneKey!, $confirmed: Boolean!) {\n    confirmMilestone(matchId: $matchId, key: $key, confirmed: $confirmed) {\n      ...JourneyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateRelationshipStatus($matchId: ID!, $status: RelationshipStatus!) {\n    updateRelationshipStatus(matchId: $matchId, status: $status) {\n      ...JourneyFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateRelationshipStatus($matchId: ID!, $status: RelationshipStatus!) {\n    updateRelationshipStatus(matchId: $matchId, status: $status) {\n      ...JourneyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondToRelationshipStatus($matchId: ID!, $accept: Boolean!) {\n    respondToRelationshipStatus(matchId: $matchId, accept: $accept) {\n      ...JourneyFields\n    }\n  }\n"): (typeof documents)["\n  mutation RespondToRelationshipStatus($matchId: ID!, $accept: Boolean!) {\n    respondToRelationshipStatus(matchId: $matchId, accept: $accept) {\n      ...JourneyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateConnectionProgress($matchId: ID!, $input: JourneySettingsInput!) {\n    updateConnectionProgress(matchId: $matchId, input: $input) {\n      ...JourneyFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateConnectionProgress($matchId: ID!, $input: JourneySettingsInput!) {\n    updateConnectionProgress(matchId: $matchId, input: $input) {\n      ...JourneyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartChallenge($challengeId: ID!, $matchId: ID!) {\n    startChallenge(challengeId: $challengeId, matchId: $matchId) {\n      ...ChallengeRunFields\n    }\n  }\n"): (typeof documents)["\n  mutation StartChallenge($challengeId: ID!, $matchId: ID!) {\n    startChallenge(challengeId: $challengeId, matchId: $matchId) {\n      ...ChallengeRunFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteChallenge($runId: ID!, $answers: [ChallengeAnswerInput!]!) {\n    completeChallenge(runId: $runId, answers: $answers) {\n      ...ChallengeRunFields\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteChallenge($runId: ID!, $answers: [ChallengeAnswerInput!]!) {\n    completeChallenge(runId: $runId, answers: $answers) {\n      ...ChallengeRunFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Conversations {\n    conversations(first: 50) {\n      nodes {\n        id\n        kind\n        title\n        unreadCount\n        closed\n        matchMode\n        imageUrl\n        updatedAt\n        otherProfile {\n          ...ProfileCardFields\n        }\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n          deleted\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Conversations {\n    conversations(first: 50) {\n      nodes {\n        id\n        kind\n        title\n        unreadCount\n        closed\n        matchMode\n        imageUrl\n        updatedAt\n        otherProfile {\n          ...ProfileCardFields\n        }\n        lastMessage {\n          id\n          body\n          kind\n          isMine\n          createdAt\n          deleted\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Conversation($id: ID!, $before: String) {\n    conversation(id: $id) {\n      id\n      kind\n      title\n      closed\n      canSend\n      matchId\n      matchMode\n      activityId\n      hostId\n      slowReveal\n      revealProgress\n      twoTruths {\n        ...TwoTruthsFields\n      }\n      otherProfile {\n        ...ProfileCardFields\n      }\n      members {\n        userId\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    messages(conversationId: $id, first: 40, before: $before) {\n      nodes {\n        ...MessageFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Conversation($id: ID!, $before: String) {\n    conversation(id: $id) {\n      id\n      kind\n      title\n      closed\n      canSend\n      matchId\n      matchMode\n      activityId\n      hostId\n      slowReveal\n      revealProgress\n      twoTruths {\n        ...TwoTruthsFields\n      }\n      otherProfile {\n        ...ProfileCardFields\n      }\n      members {\n        userId\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    messages(conversationId: $id, first: 40, before: $before) {\n      nodes {\n        ...MessageFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...MessageFields\n    }\n  }\n"): (typeof documents)["\n  mutation SendMessage($input: SendMessageInput!) {\n    sendMessage(input: $input) {\n      ...MessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkRead($conversationId: ID!) {\n    markMessageRead(conversationId: $conversationId)\n  }\n"): (typeof documents)["\n  mutation MarkRead($conversationId: ID!) {\n    markMessageRead(conversationId: $conversationId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteMessage($messageId: ID!) {\n    deleteMessage(messageId: $messageId)\n  }\n"): (typeof documents)["\n  mutation DeleteMessage($messageId: ID!) {\n    deleteMessage(messageId: $messageId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetTyping($conversationId: ID!, $typing: Boolean!) {\n    setTyping(conversationId: $conversationId, typing: $typing)\n  }\n"): (typeof documents)["\n  mutation SetTyping($conversationId: ID!, $typing: Boolean!) {\n    setTyping(conversationId: $conversationId, typing: $typing)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription MessageReceived($conversationId: ID) {\n    messageReceived(conversationId: $conversationId) {\n      ...MessageFields\n    }\n  }\n"): (typeof documents)["\n  subscription MessageReceived($conversationId: ID) {\n    messageReceived(conversationId: $conversationId) {\n      ...MessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription TypingStatus($conversationId: ID!) {\n    typingStatus(conversationId: $conversationId) {\n      typing\n      profile {\n        id\n        displayName\n      }\n    }\n  }\n"): (typeof documents)["\n  subscription TypingStatus($conversationId: ID!) {\n    typingStatus(conversationId: $conversationId) {\n      typing\n      profile {\n        id\n        displayName\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Activities($filter: ActivityFilter, $after: String) {\n    activityCategories {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    activities(filter: $filter, first: 18, after: $after) {\n      nodes {\n        ...ActivityCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    discoverCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      isMember\n      isMine\n      conversationId\n      creator {\n        id\n        displayName\n      }\n      category {\n        icon\n        tone\n      }\n    }\n  }\n"): (typeof documents)["\n  query Activities($filter: ActivityFilter, $after: String) {\n    activityCategories {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    activities(filter: $filter, first: 18, after: $after) {\n      nodes {\n        ...ActivityCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    myActivities {\n      ...ActivityCardFields\n    }\n    discoverCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      isMember\n      isMine\n      conversationId\n      creator {\n        id\n        displayName\n      }\n      category {\n        icon\n        tone\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ActivityDetail($id: ID!) {\n    activity(id: $id) {\n      ...ActivityCardFields\n      description\n      conversationId\n      safetyTips\n      cancelReason\n      participants {\n        ...ProfileCardFields\n      }\n      pendingRequests {\n        id\n        message\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query ActivityDetail($id: ID!) {\n    activity(id: $id) {\n      ...ActivityCardFields\n      description\n      conversationId\n      safetyTips\n      cancelReason\n      participants {\n        ...ProfileCardFields\n      }\n      pendingRequests {\n        id\n        message\n        createdAt\n        profile {\n          ...ProfileCardFields\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ActivityCategories {\n    activityCategories {\n      id\n      name\n      icon\n      tone\n    }\n    me {\n      id\n      profile {\n        id\n        city\n        countryCode\n        datingEnabled\n      }\n    }\n  }\n"): (typeof documents)["\n  query ActivityCategories {\n    activityCategories {\n      id\n      name\n      icon\n      tone\n    }\n    me {\n      id\n      profile {\n        id\n        city\n        countryCode\n        datingEnabled\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateActivity($input: ActivityInput!) {\n    createActivity(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation CreateActivity($input: ActivityInput!) {\n    createActivity(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateActivity($id: ID!, $input: ActivityInput!) {\n    updateActivity(id: $id, input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateActivity($id: ID!, $input: ActivityInput!) {\n    updateActivity(id: $id, input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetAnniversary($matchId: ID!, $date: Date) {\n    setAnniversary(matchId: $matchId, date: $date) {\n      ...JourneyFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetAnniversary($matchId: ID!, $date: Date) {\n    setAnniversary(matchId: $matchId, date: $date) {\n      ...JourneyFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestToJoin($activityId: ID!, $message: String) {\n    requestToJoinActivity(activityId: $activityId, message: $message) {\n      id\n      myRequestStatus\n    }\n  }\n"): (typeof documents)["\n  mutation RequestToJoin($activityId: ID!, $message: String) {\n    requestToJoinActivity(activityId: $activityId, message: $message) {\n      id\n      myRequestStatus\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation WithdrawRequest($activityId: ID!) {\n    withdrawActivityRequest(activityId: $activityId) {\n      id\n      myRequestStatus\n    }\n  }\n"): (typeof documents)["\n  mutation WithdrawRequest($activityId: ID!) {\n    withdrawActivityRequest(activityId: $activityId) {\n      id\n      myRequestStatus\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ApproveRequest($requestId: ID!) {\n    approveActivityRequest(requestId: $requestId) {\n      id\n      participantCount\n      spotsLeft\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ApproveRequest($requestId: ID!) {\n    approveActivityRequest(requestId: $requestId) {\n      id\n      participantCount\n      spotsLeft\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeclineRequest($requestId: ID!) {\n    declineActivityRequest(requestId: $requestId) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation DeclineRequest($requestId: ID!) {\n    declineActivityRequest(requestId: $requestId) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LeaveActivity($activityId: ID!) {\n    leaveActivity(activityId: $activityId) {\n      id\n      isParticipant\n    }\n  }\n"): (typeof documents)["\n  mutation LeaveActivity($activityId: ID!) {\n    leaveActivity(activityId: $activityId) {\n      id\n      isParticipant\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelActivity($activityId: ID!, $reason: String!) {\n    cancelActivity(activityId: $activityId, reason: $reason) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation CancelActivity($activityId: ID!, $reason: String!) {\n    cancelActivity(activityId: $activityId, reason: $reason) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCommunity($input: CommunityInput!) {\n    createCommunity(input: $input) {\n      id\n      name\n      conversationId\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCommunity($input: CommunityInput!) {\n    createCommunity(input: $input) {\n      id\n      name\n      conversationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteCommunity($communityId: ID!) {\n    deleteCommunity(communityId: $communityId)\n  }\n"): (typeof documents)["\n  mutation DeleteCommunity($communityId: ID!) {\n    deleteCommunity(communityId: $communityId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportCommunity($communityId: ID!, $reason: ReportReason!, $details: String) {\n    reportCommunity(communityId: $communityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation ReportCommunity($communityId: ID!, $reason: ReportReason!, $details: String) {\n    reportCommunity(communityId: $communityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation JoinCommunity($communityId: ID!) {\n    joinCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n"): (typeof documents)["\n  mutation JoinCommunity($communityId: ID!) {\n    joinCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LeaveCommunity($communityId: ID!) {\n    leaveCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n"): (typeof documents)["\n  mutation LeaveCommunity($communityId: ID!) {\n    leaveCommunity(communityId: $communityId) {\n      id\n      isMember\n      memberCount\n      conversationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MatchCelebration($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      conversationId\n      otherProfile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query MatchCelebration($id: ID!) {\n    matchDetails(id: $id) {\n      id\n      mode\n      conversationId\n      otherProfile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SearchMembers($search: String, $city: String, $first: Int) {\n    searchMembers(search: $search, city: $city, first: $first) {\n      hasMore\n      nodes {\n        id\n        displayName\n        age\n        city\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query SearchMembers($search: String, $city: String, $first: Int) {\n    searchMembers(search: $search, city: $city, first: $first) {\n      hasMore\n      nodes {\n        id\n        displayName\n        age\n        city\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EditMessage($messageId: ID!, $body: String!) {\n    editMessage(messageId: $messageId, body: $body) {\n      ...MessageFields\n    }\n  }\n"): (typeof documents)["\n  mutation EditMessage($messageId: ID!, $body: String!) {\n    editMessage(messageId: $messageId, body: $body) {\n      ...MessageFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetProfileLike($profileId: ID!, $liked: Boolean!) {\n    setProfileLike(profileId: $profileId, liked: $liked) {\n      id\n      likeCount\n      likedByViewer\n    }\n  }\n"): (typeof documents)["\n  mutation SetProfileLike($profileId: ID!, $liked: Boolean!) {\n    setProfileLike(profileId: $profileId, liked: $liked) {\n      id\n      likeCount\n      likedByViewer\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DiscoverInterests {\n    interests {\n      id\n      name\n      icon\n      category\n    }\n  }\n"): (typeof documents)["\n  query DiscoverInterests {\n    interests {\n      id\n      name\n      icon\n      category\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DiscoverActivities {\n    discoverActivities(first: 3) {\n      ...ActivityCardFields\n    }\n  }\n"): (typeof documents)["\n  query DiscoverActivities {\n    discoverActivities(first: 3) {\n      ...ActivityCardFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Chemistry {\n    chemistryQueued\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n    chemistrySessions {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  query Chemistry {\n    chemistryQueued\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n    chemistrySessions {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ChemistrySession($id: ID!) {\n    chemistrySession(id: $id) {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  query ChemistrySession($id: ID!) {\n    chemistrySession(id: $id) {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartChemistry {\n    startChemistrySession {\n      queued\n      message\n      status {\n        queued\n        paused\n        joinedAt\n        waitingSeconds\n      }\n      session {\n        id\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation StartChemistry {\n    startChemistrySession {\n      queued\n      message\n      status {\n        queued\n        paused\n        joinedAt\n        waitingSeconds\n      }\n      session {\n        id\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LeaveChemistryQueue {\n    leaveChemistryQueue\n  }\n"): (typeof documents)["\n  mutation LeaveChemistryQueue {\n    leaveChemistryQueue\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation PauseChemistryQueue {\n    pauseChemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n"): (typeof documents)["\n  mutation PauseChemistryQueue {\n    pauseChemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ChemistryQueueStatus {\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n"): (typeof documents)["\n  query ChemistryQueueStatus {\n    chemistryQueue {\n      queued\n      paused\n      joinedAt\n      waitingSeconds\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitChemistryAnswer($sessionId: ID!, $questionKey: String!, $answer: String!) {\n    submitChemistryAnswer(sessionId: $sessionId, questionKey: $questionKey, answer: $answer) {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitChemistryAnswer($sessionId: ID!, $questionKey: String!, $answer: String!) {\n    submitChemistryAnswer(sessionId: $sessionId, questionKey: $questionKey, answer: $answer) {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdvanceChemistry($sessionId: ID!) {\n    advanceChemistryStage(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  mutation AdvanceChemistry($sessionId: ID!) {\n    advanceChemistryStage(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RevealProfile($sessionId: ID!) {\n    revealProfile(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  mutation RevealProfile($sessionId: ID!) {\n    revealProfile(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptChemistry($sessionId: ID!) {\n    acceptChemistryConnection(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"): (typeof documents)["\n  mutation AcceptChemistry($sessionId: ID!) {\n    acceptChemistryConnection(sessionId: $sessionId) {\n      ...ChemistryFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EndChemistry($sessionId: ID!) {\n    endChemistrySession(sessionId: $sessionId)\n  }\n"): (typeof documents)["\n  mutation EndChemistry($sessionId: ID!) {\n    endChemistrySession(sessionId: $sessionId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Gifts {\n    giftCatalogue {\n      ...GiftFields\n    }\n    myGiftInventory {\n      canClaimWeekly\n      nextClaimAt\n      weeklyAllowanceTotal\n      items {\n        quantity\n        gift {\n          ...GiftFields\n        }\n      }\n      received {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    giftHistory(first: 30) {\n      nodes {\n        id\n        message\n        direction\n        createdAt\n        gift {\n          ...GiftFields\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Gifts {\n    giftCatalogue {\n      ...GiftFields\n    }\n    myGiftInventory {\n      canClaimWeekly\n      nextClaimAt\n      weeklyAllowanceTotal\n      items {\n        quantity\n        gift {\n          ...GiftFields\n        }\n      }\n      received {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    giftHistory(first: 30) {\n      nodes {\n        id\n        message\n        direction\n        createdAt\n        gift {\n          ...GiftFields\n        }\n        counterpart {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          isPhotoVerified\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClaimWeeklyGifts {\n    claimWeeklyGifts {\n      canClaimWeekly\n      nextClaimAt\n      items {\n        quantity\n        gift {\n          id\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ClaimWeeklyGifts {\n    claimWeeklyGifts {\n      canClaimWeekly\n      nextClaimAt\n      items {\n        quantity\n        gift {\n          id\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendGift($input: SendGiftInput!) {\n    sendGift(input: $input) {\n      id\n      gift {\n        id\n        name\n        icon\n        tone\n        animation\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SendGift($input: SendGiftInput!) {\n    sendGift(input: $input) {\n      id\n      gift {\n        id\n        name\n        icon\n        tone\n        animation\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query LoveDna {\n    loveDnaQuestions {\n      id\n      key\n      section\n      prompt\n      kind\n      max\n      minLabel\n      maxLabel\n      choices {\n        value\n        label\n      }\n    }\n    myLoveDnaAnswers {\n      questionId\n      value\n      values\n      scale\n    }\n    myLoveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      shareUrl\n      computedAt\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    me {\n      id\n      privacy {\n        loveDnaVisibility\n        shareLoveDnaPublicly\n      }\n      profile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query LoveDna {\n    loveDnaQuestions {\n      id\n      key\n      section\n      prompt\n      kind\n      max\n      minLabel\n      maxLabel\n      choices {\n        value\n        label\n      }\n    }\n    myLoveDnaAnswers {\n      questionId\n      value\n      values\n      scale\n    }\n    myLoveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      shareUrl\n      computedAt\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    me {\n      id\n      privacy {\n        loveDnaVisibility\n        shareLoveDnaPublicly\n      }\n      profile {\n        id\n        displayName\n        avatarSeed\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitLoveDnaAnswers($answers: [LoveDnaAnswerInput!]!) {\n    submitLoveDnaAnswers(answers: $answers) {\n      questionId\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitLoveDnaAnswers($answers: [LoveDnaAnswerInput!]!) {\n    submitLoveDnaAnswers(answers: $answers) {\n      questionId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CalculateLoveDna {\n    calculateLoveDna {\n      archetype\n      title\n    }\n  }\n"): (typeof documents)["\n  mutation CalculateLoveDna {\n    calculateLoveDna {\n      archetype\n      title\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateLoveDnaPrivacy($visibility: SectionVisibility!, $sharePublicly: Boolean!) {\n    updateLoveDnaPrivacy(visibility: $visibility, sharePublicly: $sharePublicly) {\n      loveDnaVisibility\n      shareLoveDnaPublicly\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateLoveDnaPrivacy($visibility: SectionVisibility!, $sharePublicly: Boolean!) {\n    updateLoveDnaPrivacy(visibility: $visibility, sharePublicly: $sharePublicly) {\n      loveDnaVisibility\n      shareLoveDnaPublicly\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PublicLoveDna($slug: String!) {\n    publicLoveDna(slug: $slug) {\n      displayName\n      avatarSeed\n      result {\n        archetype\n        title\n        tagline\n        summary\n        loveLanguages\n        dimensions {\n          key\n          label\n          score\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query PublicLoveDna($slug: String!) {\n    publicLoveDna(slug: $slug) {\n      displayName\n      avatarSeed\n      result {\n        archetype\n        title\n        tagline\n        summary\n        loveLanguages\n        dimensions {\n          key\n          label\n          score\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query VibeCheck {\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        category\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n    myStreaks {\n      kind\n      currentCount\n      longestCount\n      activeToday\n    }\n  }\n"): (typeof documents)["\n  query VibeCheck {\n    dailyVibeCheck {\n      date\n      completed\n      questions {\n        id\n        prompt\n        optionA\n        optionB\n        category\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n    myStreaks {\n      kind\n      currentCount\n      longestCount\n      activeToday\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnswerVibeCheck($questionId: ID!, $choice: VibeChoice!) {\n    answerVibeCheck(questionId: $questionId, choice: $choice) {\n      reward\n      question {\n        id\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AnswerVibeCheck($questionId: ID!, $choice: VibeChoice!) {\n    answerVibeCheck(questionId: $questionId, choice: $choice) {\n      reward\n      question {\n        id\n        myChoice\n        stats {\n          totalAnswers\n          percentA\n          percentB\n        }\n      }\n      streak {\n        currentCount\n        longestCount\n        activeToday\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation GenerateBio($input: BioSuggestionInput!) {\n    generateBioSuggestions(input: $input) {\n      suggestions\n      source\n      notice\n    }\n  }\n"): (typeof documents)["\n  mutation GenerateBio($input: BioSuggestionInput!) {\n    generateBioSuggestions(input: $input) {\n      suggestions\n      source\n      notice\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConversationStarters($matchId: ID!, $tone: String) {\n    generateConversationStarters(matchId: $matchId, tone: $tone) {\n      suggestions\n      source\n      notice\n    }\n  }\n"): (typeof documents)["\n  mutation ConversationStarters($matchId: ID!, $tone: String) {\n    generateConversationStarters(matchId: $matchId, tone: $tone) {\n      suggestions\n      source\n      notice\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DateIdeas($input: DateIdeasInput!) {\n    suggestDateIdeas(input: $input) {\n      suggestions\n      source\n      notice\n      verified {\n        kind\n        title\n        detail\n        link\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DateIdeas($input: DateIdeasInput!) {\n    suggestDateIdeas(input: $input) {\n      suggestions\n      source\n      notice\n      verified {\n        kind\n        title\n        detail\n        link\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ExplainCompatibility($profileId: ID!) {\n    explainCompatibility(profileId: $profileId) {\n      suggestions\n      source\n      notice\n    }\n  }\n"): (typeof documents)["\n  mutation ExplainCompatibility($profileId: ID!) {\n    explainCompatibility(profileId: $profileId) {\n      suggestions\n      source\n      notice\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Cupid {\n    appConfig {\n      aiConfigured\n    }\n    me {\n      id\n      profile {\n        id\n        bio\n        city\n        displayName\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    eventCities {\n      slug\n      name\n      state\n    }\n  }\n"): (typeof documents)["\n  query Cupid {\n    appConfig {\n      aiConfigured\n    }\n    me {\n      id\n      profile {\n        id\n        bio\n        city\n        displayName\n      }\n    }\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    eventCities {\n      slug\n      name\n      state\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DoubleDates {\n    myDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      status\n      isMine\n      members {\n        status\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    discoverDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      likedByMyGroup\n      members {\n        status\n        profile {\n          id\n          displayName\n          avatarSeed\n          age\n          isPhotoVerified\n          interests {\n            id\n            name\n            icon\n          }\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    doubleDateMatches {\n      id\n      conversationId\n      createdAt\n      groups {\n        id\n        name\n      }\n    }\n    doubleDateFriendOptions {\n      id\n      displayName\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  query DoubleDates {\n    myDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      status\n      isMine\n      members {\n        status\n        isMe\n        profile {\n          id\n          displayName\n          avatarSeed\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    discoverDoubleDateGroups {\n      id\n      name\n      bio\n      city\n      likedByMyGroup\n      members {\n        status\n        profile {\n          id\n          displayName\n          avatarSeed\n          age\n          isPhotoVerified\n          interests {\n            id\n            name\n            icon\n          }\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    doubleDateMatches {\n      id\n      conversationId\n      createdAt\n      groups {\n        id\n        name\n      }\n    }\n    doubleDateFriendOptions {\n      id\n      displayName\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateDoubleDateGroup($input: CreateDoubleDateGroupInput!) {\n    createDoubleDateGroup(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation CreateDoubleDateGroup($input: CreateDoubleDateGroupInput!) {\n    createDoubleDateGroup(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RespondDoubleDate($groupId: ID!, $accept: Boolean!) {\n    respondToDoubleDateInvite(groupId: $groupId, accept: $accept) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation RespondDoubleDate($groupId: ID!, $accept: Boolean!) {\n    respondToDoubleDateInvite(groupId: $groupId, accept: $accept) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LikeDoubleDateGroup($fromGroupId: ID!, $toGroupId: ID!) {\n    likeDoubleDateGroup(fromGroupId: $fromGroupId, toGroupId: $toGroupId) {\n      matched\n      match {\n        id\n        conversationId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation LikeDoubleDateGroup($fromGroupId: ID!, $toGroupId: ID!) {\n    likeDoubleDateGroup(fromGroupId: $fromGroupId, toGroupId: $toGroupId) {\n      matched\n      match {\n        id\n        conversationId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation LeaveDoubleDateGroup($groupId: ID!) {\n    leaveDoubleDateGroup(groupId: $groupId)\n  }\n"): (typeof documents)["\n  mutation LeaveDoubleDateGroup($groupId: ID!) {\n    leaveDoubleDateGroup(groupId: $groupId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyProfile {\n    me {\n      id\n      profile {\n        ...ProfileFullFields\n      }\n      profileCompletion {\n        percent\n        missing\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n    myAchievements {\n      key\n      title\n      description\n      icon\n      progress\n      target\n      earned\n    }\n    myCompliments {\n      id\n      body\n      createdAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query MyProfile {\n    me {\n      id\n      profile {\n        ...ProfileFullFields\n      }\n      profileCompletion {\n        percent\n        missing\n      }\n    }\n    interests {\n      id\n      slug\n      name\n      category\n      icon\n    }\n    profilePromptCatalogue {\n      key\n      prompt\n    }\n    myAchievements {\n      key\n      title\n      description\n      icon\n      progress\n      target\n      earned\n    }\n    myCompliments {\n      id\n      body\n      createdAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...ProfileFullFields\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateProfile($input: UpdateProfileInput!) {\n    updateProfile(input: $input) {\n      ...ProfileFullFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetIntentions($intentions: [Intention!]!, $energyLevels: [Int!]!) {\n    setIntentions(intentions: $intentions, energyLevels: $energyLevels) {\n      id\n      intentions\n      energyLevels\n    }\n  }\n"): (typeof documents)["\n  mutation SetIntentions($intentions: [Intention!]!, $energyLevels: [Int!]!) {\n    setIntentions(intentions: $intentions, energyLevels: $energyLevels) {\n      id\n      intentions\n      energyLevels\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetInterests($interestIds: [ID!]!) {\n    setInterests(interestIds: $interestIds) {\n      id\n      interests {\n        id\n        name\n        icon\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetInterests($interestIds: [ID!]!) {\n    setInterests(interestIds: $interestIds) {\n      id\n      interests {\n        id\n        name\n        icon\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpsertPrompts($prompts: [PromptInput!]!) {\n    upsertPrompts(prompts: $prompts) {\n      id\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpsertPrompts($prompts: [PromptInput!]!) {\n    upsertPrompts(prompts: $prompts) {\n      id\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateUpload($input: UploadRequestInput!) {\n    createUpload(input: $input) {\n      uploadUrl\n      method\n      token\n      maxBytes\n      headers {\n        name\n        value\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateUpload($input: UploadRequestInput!) {\n    createUpload(input: $input) {\n      uploadUrl\n      method\n      token\n      maxBytes\n      headers {\n        name\n        value\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UploadProfilePhoto($uploadToken: String!) {\n    uploadProfilePhoto(uploadToken: $uploadToken) {\n      id\n      url\n    }\n  }\n"): (typeof documents)["\n  mutation UploadProfilePhoto($uploadToken: String!) {\n    uploadProfilePhoto(uploadToken: $uploadToken) {\n      id\n      url\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReorderProfilePhotos($photoIds: [ID!]!) {\n    reorderProfilePhotos(photoIds: $photoIds) {\n      id\n      url\n    }\n  }\n"): (typeof documents)["\n  mutation ReorderProfilePhotos($photoIds: [ID!]!) {\n    reorderProfilePhotos(photoIds: $photoIds) {\n      id\n      url\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveProfilePhoto($photoId: ID!) {\n    removeProfilePhoto(photoId: $photoId)\n  }\n"): (typeof documents)["\n  mutation RemoveProfilePhoto($photoId: ID!) {\n    removeProfilePhoto(photoId: $photoId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation HideCompliment($id: ID!, $report: Boolean) {\n    hideCompliment(id: $id, report: $report)\n  }\n"): (typeof documents)["\n  mutation HideCompliment($id: ID!, $report: Boolean) {\n    hideCompliment(id: $id, report: $report)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendCompliment($profileId: ID!, $body: String!) {\n    sendCompliment(profileId: $profileId, body: $body)\n  }\n"): (typeof documents)["\n  mutation SendCompliment($profileId: ID!, $body: String!) {\n    sendCompliment(profileId: $profileId, body: $body)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Premium {\n    appConfig {\n      paymentsConfigured\n    }\n    subscriptionPlans {\n      id\n      code\n      name\n      description\n      priceLabel\n      features\n      purchasable\n    }\n    subscriptionStatus {\n      status\n      isPaid\n      currentPeriodEnd\n      plan {\n        id\n        code\n        name\n      }\n    }\n    paymentHistory {\n      id\n      reference\n      amountLabel\n      status\n      planName\n      createdAt\n    }\n  }\n"): (typeof documents)["\n  query Premium {\n    appConfig {\n      paymentsConfigured\n    }\n    subscriptionPlans {\n      id\n      code\n      name\n      description\n      priceLabel\n      features\n      purchasable\n    }\n    subscriptionStatus {\n      status\n      isPaid\n      currentPeriodEnd\n      plan {\n        id\n        code\n        name\n      }\n    }\n    paymentHistory {\n      id\n      reference\n      amountLabel\n      status\n      planName\n      createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyPayment($reference: String!) {\n    verifyPayment(reference: $reference)\n  }\n"): (typeof documents)["\n  mutation VerifyPayment($reference: String!) {\n    verifyPayment(reference: $reference)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCheckout($planCode: PlanCode!) {\n    createCheckout(planCode: $planCode) {\n      authorizationUrl\n      reference\n    }\n  }\n"): (typeof documents)["\n  mutation CreateCheckout($planCode: PlanCode!) {\n    createCheckout(planCode: $planCode) {\n      authorizationUrl\n      reference\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ProfileBoost {\n    profileBoost {\n      key\n      area\n      title\n      detail\n      href\n      done\n    }\n  }\n"): (typeof documents)["\n  query ProfileBoost {\n    profileBoost {\n      key\n      area\n      title\n      detail\n      href\n      done\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PublicEventCardFields on PublicEvent {\n    id\n    title\n    imageUrl\n    startsAt\n    endsAt\n    city\n    state\n    venueName\n    areaLabel\n    isFree\n    priceLabel\n    eventUrl\n    ticketUrl\n    organiserName\n    sourceLabel\n    planCount\n    category {\n      id\n      name\n      icon\n      tone\n    }\n  }\n"): (typeof documents)["\n  fragment PublicEventCardFields on PublicEvent {\n    id\n    title\n    imageUrl\n    startsAt\n    endsAt\n    city\n    state\n    venueName\n    areaLabel\n    isFree\n    priceLabel\n    eventUrl\n    ticketUrl\n    organiserName\n    sourceLabel\n    planCount\n    category {\n      id\n      name\n      icon\n      tone\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PublicEvents($filter: PublicEventFilter, $after: String) {\n    publicEvents(filter: $filter, first: 12, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query PublicEvents($filter: PublicEventFilter, $after: String) {\n    publicEvents(filter: $filter, first: 12, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query EventCities {\n    eventCities {\n      slug\n      name\n      state\n      active\n      upcomingCount\n    }\n  }\n"): (typeof documents)["\n  query EventCities {\n    eventCities {\n      slug\n      name\n      state\n      active\n      upcomingCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PublicEventDetail($id: ID!) {\n    publicEvent(id: $id) {\n      ...PublicEventCardFields\n      description\n      status\n      hidden\n      plans {\n        ...ActivityCardFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query PublicEventDetail($id: ID!) {\n    publicEvent(id: $id) {\n      ...PublicEventCardFields\n      description\n      status\n      hidden\n      plans {\n        ...ActivityCardFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetActivityImage($activityId: ID!, $uploadToken: String!) {\n    setActivityImage(activityId: $activityId, uploadToken: $uploadToken) {\n      id\n      imageUrl\n    }\n  }\n"): (typeof documents)["\n  mutation SetActivityImage($activityId: ID!, $uploadToken: String!) {\n    setActivityImage(activityId: $activityId, uploadToken: $uploadToken) {\n      id\n      imageUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveActivityImage($activityId: ID!) {\n    removeActivityImage(activityId: $activityId) {\n      id\n      imageUrl\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveActivityImage($activityId: ID!) {\n    removeActivityImage(activityId: $activityId) {\n      id\n      imageUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminEventsPage($after: String) {\n    me {\n      id\n      role\n    }\n    adminEventSyncStatus {\n      total\n      hidden\n      addedByStaff\n      providers {\n        name\n        label\n        configured\n        help\n        lastRunAt\n        lastOk\n        lastError\n        lastUpserted\n      }\n    }\n    adminEventCities {\n      slug\n      name\n      state\n      active\n    }\n    adminExternalEvents(first: 30, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n        hidden\n        status\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    activityCategories {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  query AdminEventsPage($after: String) {\n    me {\n      id\n      role\n    }\n    adminEventSyncStatus {\n      total\n      hidden\n      addedByStaff\n      providers {\n        name\n        label\n        configured\n        help\n        lastRunAt\n        lastOk\n        lastError\n        lastUpserted\n      }\n    }\n    adminEventCities {\n      slug\n      name\n      state\n      active\n    }\n    adminExternalEvents(first: 30, after: $after) {\n      nodes {\n        ...PublicEventCardFields\n        hidden\n        status\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n    activityCategories {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminCreateExternalEvent($input: AdminEventInput!) {\n    adminCreateExternalEvent(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation AdminCreateExternalEvent($input: AdminEventInput!) {\n    adminCreateExternalEvent(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSetEventHidden($id: ID!, $hidden: Boolean!, $reason: String) {\n    adminSetEventHidden(id: $id, hidden: $hidden, reason: $reason) {\n      id\n      hidden\n    }\n  }\n"): (typeof documents)["\n  mutation AdminSetEventHidden($id: ID!, $hidden: Boolean!, $reason: String) {\n    adminSetEventHidden(id: $id, hidden: $hidden, reason: $reason) {\n      id\n      hidden\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRunEventSync($everyState: Boolean) {\n    adminRunEventSync(everyState: $everyState)\n  }\n"): (typeof documents)["\n  mutation AdminRunEventSync($everyState: Boolean) {\n    adminRunEventSync(everyState: $everyState)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminAddEventCity($name: String!, $state: String) {\n    adminAddEventCity(name: $name, state: $state) {\n      slug\n    }\n  }\n"): (typeof documents)["\n  mutation AdminAddEventCity($name: String!, $state: String) {\n    adminAddEventCity(name: $name, state: $state) {\n      slug\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSetEventCityActive($slug: String!, $active: Boolean!) {\n    adminSetEventCityActive(slug: $slug, active: $active) {\n      slug\n      active\n    }\n  }\n"): (typeof documents)["\n  mutation AdminSetEventCityActive($slug: String!, $active: Boolean!) {\n    adminSetEventCityActive(slug: $slug, active: $active) {\n      slug\n      active\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Owambe {\n    owambe {\n      live\n      startsAt\n      endsAt\n      bonusAmount\n      canClaimBonus\n    }\n  }\n"): (typeof documents)["\n  query Owambe {\n    owambe {\n      live\n      startsAt\n      endsAt\n      bonusAmount\n      canClaimBonus\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ClaimOwambeBonus {\n    claimOwambeBonus\n  }\n"): (typeof documents)["\n  mutation ClaimOwambeBonus {\n    claimOwambeBonus\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GoldenHour {\n    goldenHour {\n      revealed\n      revealAt\n      closesAt\n    }\n  }\n"): (typeof documents)["\n  query GoldenHour {\n    goldenHour {\n      revealed\n      revealAt\n      closesAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Shop {\n    mySoftCash {\n      balance\n    }\n    shopItems {\n      key\n      name\n      description\n      priceKobo\n      priceLabel\n      purchasable\n      owned\n      equipped\n    }\n  }\n"): (typeof documents)["\n  query Shop {\n    mySoftCash {\n      balance\n    }\n    shopItems {\n      key\n      name\n      description\n      priceKobo\n      priceLabel\n      purchasable\n      owned\n      equipped\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BuyShopItem($key: String!) {\n    buyShopItem(key: $key) {\n      authorizationUrl\n      reference\n    }\n  }\n"): (typeof documents)["\n  mutation BuyShopItem($key: String!) {\n    buyShopItem(key: $key) {\n      authorizationUrl\n      reference\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation EquipShopItem($key: String) {\n    equipShopItem(key: $key)\n  }\n"): (typeof documents)["\n  mutation EquipShopItem($key: String) {\n    equipShopItem(key: $key)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query WeeklyWrapped {\n    weeklyWrapped {\n      name\n      streak\n      likesReceived\n      matchesMade\n      messagesSent\n      vibeAnswers\n      giftsReceived\n      dashedOut\n      dashedIn\n      title\n    }\n  }\n"): (typeof documents)["\n  query WeeklyWrapped {\n    weeklyWrapped {\n      name\n      streak\n      likesReceived\n      matchesMade\n      messagesSent\n      vibeAnswers\n      giftsReceived\n      dashedOut\n      dashedIn\n      title\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DateSpots($city: String) {\n    dateSpots(city: $city) {\n      name\n      area\n      kind\n      note\n    }\n  }\n"): (typeof documents)["\n  query DateSpots($city: String) {\n    dateSpots(city: $city) {\n      name\n      area\n      kind\n      note\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DateBet($matchId: ID!) {\n    dateBet(matchId: $matchId) {\n      id\n      matchId\n      amount\n      status\n      proposedByMe\n      iPaid\n    }\n  }\n"): (typeof documents)["\n  query DateBet($matchId: ID!) {\n    dateBet(matchId: $matchId) {\n      id\n      matchId\n      amount\n      status\n      proposedByMe\n      iPaid\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ProposeDateBet($matchId: ID!, $amount: Float!) {\n    proposeDateBet(matchId: $matchId, amount: $amount) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ProposeDateBet($matchId: ID!, $amount: Float!) {\n    proposeDateBet(matchId: $matchId, amount: $amount) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnswerDateBet($id: ID!, $accept: Boolean!) {\n    answerDateBet(id: $id, accept: $accept) {\n      id\n      status\n      iPaid\n    }\n  }\n"): (typeof documents)["\n  mutation AnswerDateBet($id: ID!, $accept: Boolean!) {\n    answerDateBet(id: $id, accept: $accept) {\n      id\n      status\n      iPaid\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation WriteVouch($subjectId: ID!, $body: String!) {\n    writeVouch(subjectId: $subjectId, body: $body) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation WriteVouch($subjectId: ID!, $body: String!) {\n    writeVouch(subjectId: $subjectId, body: $body) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveVouch($id: ID!) {\n    removeVouch(id: $id)\n  }\n"): (typeof documents)["\n  mutation RemoveVouch($id: ID!) {\n    removeVouch(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetMood($mood: String) {\n    setMood(mood: $mood)\n  }\n"): (typeof documents)["\n  mutation SetMood($mood: String) {\n    setMood(mood: $mood)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetSlowReveal($matchId: ID!, $enabled: Boolean!) {\n    setSlowReveal(matchId: $matchId, enabled: $enabled)\n  }\n"): (typeof documents)["\n  mutation SetSlowReveal($matchId: ID!, $enabled: Boolean!) {\n    setSlowReveal(matchId: $matchId, enabled: $enabled)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveVoiceIntro($uploadToken: String!) {\n    saveVoiceIntro(uploadToken: $uploadToken)\n  }\n"): (typeof documents)["\n  mutation SaveVoiceIntro($uploadToken: String!) {\n    saveVoiceIntro(uploadToken: $uploadToken)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveVoiceIntro {\n    removeVoiceIntro\n  }\n"): (typeof documents)["\n  mutation RemoveVoiceIntro {\n    removeVoiceIntro\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment TwoTruthsFields on TwoTruthsGame {\n    id\n    authorName\n    authorIsMe\n    statements\n    done\n    lieIndex\n    myGuess\n    guessedRight\n  }\n"): (typeof documents)["\n  fragment TwoTruthsFields on TwoTruthsGame {\n    id\n    authorName\n    authorIsMe\n    statements\n    done\n    lieIndex\n    myGuess\n    guessedRight\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartTwoTruths($conversationId: ID!, $statements: [String!]!, $lieIndex: Int!) {\n    startTwoTruths(conversationId: $conversationId, statements: $statements, lieIndex: $lieIndex) {\n      ...TwoTruthsFields\n    }\n  }\n"): (typeof documents)["\n  mutation StartTwoTruths($conversationId: ID!, $statements: [String!]!, $lieIndex: Int!) {\n    startTwoTruths(conversationId: $conversationId, statements: $statements, lieIndex: $lieIndex) {\n      ...TwoTruthsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation GuessTwoTruths($id: ID!, $guess: Int!) {\n    guessTwoTruths(id: $id, guess: $guess) {\n      ...TwoTruthsFields\n    }\n  }\n"): (typeof documents)["\n  mutation GuessTwoTruths($id: ID!, $guess: Int!) {\n    guessTwoTruths(id: $id, guess: $guess) {\n      ...TwoTruthsFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveCoverPhoto($uploadToken: String!) {\n    saveCoverPhoto(uploadToken: $uploadToken)\n  }\n"): (typeof documents)["\n  mutation SaveCoverPhoto($uploadToken: String!) {\n    saveCoverPhoto(uploadToken: $uploadToken)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveCoverPhoto {\n    removeCoverPhoto\n  }\n"): (typeof documents)["\n  mutation RemoveCoverPhoto {\n    removeCoverPhoto\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProfileCardFields on Profile {\n    id\n    displayName\n    age\n    city\n    avatarSeed\n    isPhotoVerified\n    intentions\n    energyLevels\n    datingEnabled\n    friendshipEnabled\n    lastActiveLabel\n    mood\n    frame\n    photos {\n      id\n      url\n      avatarSeed\n    }\n  }\n"): (typeof documents)["\n  fragment ProfileCardFields on Profile {\n    id\n    displayName\n    age\n    city\n    avatarSeed\n    isPhotoVerified\n    intentions\n    energyLevels\n    datingEnabled\n    friendshipEnabled\n    lastActiveLabel\n    mood\n    frame\n    photos {\n      id\n      url\n      avatarSeed\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProfileFullFields on Profile {\n    ...ProfileCardFields\n    voiceIntroUrl\n    coverUrl\n    vouchCount\n    vouches {\n      id\n      body\n      createdAt\n      author {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    softCashReceived\n    softCashTitle\n    bio\n    gender\n    genderLabel\n    pronouns\n    occupation\n    education\n    countryCode\n    energyLevels\n    currentMode\n    communicationStyle\n    loveLanguages\n    coreValues\n    favouriteActivities\n    isMe\n    interests {\n      id\n      slug\n      name\n      icon\n      category\n    }\n    lifestyle {\n      key\n      value\n    }\n    prompts {\n      key\n      prompt\n      answer\n    }\n    badges {\n      key\n      title\n    }\n    loveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    likeCount\n    likedByViewer\n    giftsReceivedCount\n    relationship {\n      likedByMe\n      likesMe\n      matchId\n      matchMode\n      conversationId\n      blockedByMe\n    }\n  }\n"): (typeof documents)["\n  fragment ProfileFullFields on Profile {\n    ...ProfileCardFields\n    voiceIntroUrl\n    coverUrl\n    vouchCount\n    vouches {\n      id\n      body\n      createdAt\n      author {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    softCashReceived\n    softCashTitle\n    bio\n    gender\n    genderLabel\n    pronouns\n    occupation\n    education\n    countryCode\n    energyLevels\n    currentMode\n    communicationStyle\n    loveLanguages\n    coreValues\n    favouriteActivities\n    isMe\n    interests {\n      id\n      slug\n      name\n      icon\n      category\n    }\n    lifestyle {\n      key\n      value\n    }\n    prompts {\n      key\n      prompt\n      answer\n    }\n    badges {\n      key\n      title\n    }\n    loveDna {\n      archetype\n      title\n      tagline\n      summary\n      loveLanguages\n      communicationStyle\n      dimensions {\n        key\n        label\n        score\n      }\n    }\n    likeCount\n    likedByViewer\n    giftsReceivedCount\n    relationship {\n      likedByMe\n      likesMe\n      matchId\n      matchMode\n      conversationId\n      blockedByMe\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ViewerFields on Viewer {\n    id\n    email\n    emailVerified\n    phone\n    phoneVerified\n    role\n    status\n    statusReason\n    suspendedUntil\n    onboardingCompleted\n    deletionRequestedAt\n    profile {\n      ...ProfileCardFields\n      currentMode\n      countryCode\n    }\n  }\n"): (typeof documents)["\n  fragment ViewerFields on Viewer {\n    id\n    email\n    emailVerified\n    phone\n    phoneVerified\n    role\n    status\n    statusReason\n    suspendedUntil\n    onboardingCompleted\n    deletionRequestedAt\n    profile {\n      ...ProfileCardFields\n      currentMode\n      countryCode\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment DiscoveryCardFields on DiscoveryCard {\n    mode\n    availableModes\n    strength\n    reasons {\n      kind\n      label\n    }\n    sharedInterests {\n      id\n      name\n      icon\n    }\n    profile {\n      ...ProfileCardFields\n      bio\n      occupation\n      energyLevels\n      interests {\n        id\n        name\n        icon\n      }\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment DiscoveryCardFields on DiscoveryCard {\n    mode\n    availableModes\n    strength\n    reasons {\n      kind\n      label\n    }\n    sharedInterests {\n      id\n      name\n      icon\n    }\n    profile {\n      ...ProfileCardFields\n      bio\n      occupation\n      energyLevels\n      interests {\n        id\n        name\n        icon\n      }\n      prompts {\n        key\n        prompt\n        answer\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment MessageFields on Message {\n    id\n    conversationId\n    senderId\n    isMine\n    kind\n    body\n    mediaUrl\n    safetyTip\n    createdAt\n    edited\n    editedAt\n    replyTo {\n      id\n      senderName\n      isMine\n      preview\n      deleted\n    }\n    deleted\n    readByOthers\n    gift {\n      slug\n      name\n      emoji\n    }\n    sender {\n      id\n      displayName\n      isPhotoVerified\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment MessageFields on Message {\n    id\n    conversationId\n    senderId\n    isMine\n    kind\n    body\n    mediaUrl\n    safetyTip\n    createdAt\n    edited\n    editedAt\n    replyTo {\n      id\n      senderName\n      isMine\n      preview\n      deleted\n    }\n    deleted\n    readByOthers\n    gift {\n      slug\n      name\n      emoji\n    }\n    sender {\n      id\n      displayName\n      isPhotoVerified\n      avatarSeed\n      photos {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ActivityCardFields on Activity {\n    id\n    title\n    startsAt\n    endsAt\n    areaLabel\n    city\n    maxParticipants\n    participantCount\n    spotsLeft\n    imageUrl\n    externalEvent {\n      id\n      title\n    }\n    intention\n    status\n    isHost\n    isParticipant\n    myRequestStatus\n    pendingRequests {\n      id\n    }\n    category {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    host {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment ActivityCardFields on Activity {\n    id\n    title\n    startsAt\n    endsAt\n    areaLabel\n    city\n    maxParticipants\n    participantCount\n    spotsLeft\n    imageUrl\n    externalEvent {\n      id\n      title\n    }\n    intention\n    status\n    isHost\n    isParticipant\n    myRequestStatus\n    pendingRequests {\n      id\n    }\n    category {\n      id\n      slug\n      name\n      icon\n      tone\n    }\n    host {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment GiftFields on Gift {\n    id\n    slug\n    name\n    description\n    category\n    isPremium\n    priceLabel\n    romantic\n    audience\n    icon\n    tone\n    animation\n    weeklyAllowance\n    available\n    availabilityNote\n  }\n"): (typeof documents)["\n  fragment GiftFields on Gift {\n    id\n    slug\n    name\n    description\n    category\n    isPremium\n    priceLabel\n    romantic\n    audience\n    icon\n    tone\n    animation\n    weeklyAllowance\n    available\n    availabilityNote\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment JourneyFields on ConnectionJourney {\n    matchId\n    mode\n    stage\n    stageKey\n    paused\n    hiddenByMe\n    relationshipStatus\n    proposedStatus\n    proposedByMe\n    availableStatuses\n    anniversaryOn\n    remindersEnabled\n    suggestions\n    stages {\n      stage\n      key\n      title\n      description\n      reached\n    }\n    milestones {\n      key\n      title\n      description\n      kind\n      achieved\n      achievedAt\n      confirmedByMe\n      confirmedByThem\n    }\n  }\n"): (typeof documents)["\n  fragment JourneyFields on ConnectionJourney {\n    matchId\n    mode\n    stage\n    stageKey\n    paused\n    hiddenByMe\n    relationshipStatus\n    proposedStatus\n    proposedByMe\n    availableStatuses\n    anniversaryOn\n    remindersEnabled\n    suggestions\n    stages {\n      stage\n      key\n      title\n      description\n      reached\n    }\n    milestones {\n      key\n      title\n      description\n      kind\n      achieved\n      achievedAt\n      confirmedByMe\n      confirmedByThem\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ChemistryFields on ChemistrySession {\n    id\n    stage\n    stageNumber\n    iAdvanced\n    partnerAdvanced\n    iRevealed\n    partnerRevealed\n    iAccepted\n    partnerAccepted\n    matchId\n    matchingAnswers\n    createdAt\n    updatedAt\n    partner {\n      alias\n      avatarSeed\n      revealed\n      sharedInterestCount\n      profile {\n        ...ProfileCardFields\n        bio\n      }\n    }\n    prompts {\n      key\n      prompt\n      kind\n      options\n      optional\n      myAnswer\n      partnerAnswer\n      partnerAnswered\n    }\n    history {\n      key\n      prompt\n      myAnswer\n      partnerAnswer\n    }\n  }\n"): (typeof documents)["\n  fragment ChemistryFields on ChemistrySession {\n    id\n    stage\n    stageNumber\n    iAdvanced\n    partnerAdvanced\n    iRevealed\n    partnerRevealed\n    iAccepted\n    partnerAccepted\n    matchId\n    matchingAnswers\n    createdAt\n    updatedAt\n    partner {\n      alias\n      avatarSeed\n      revealed\n      sharedInterestCount\n      profile {\n        ...ProfileCardFields\n        bio\n      }\n    }\n    prompts {\n      key\n      prompt\n      kind\n      options\n      optional\n      myAnswer\n      partnerAnswer\n      partnerAnswered\n    }\n    history {\n      key\n      prompt\n      myAnswer\n      partnerAnswer\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment NotificationFields on Notification {\n    id\n    kind\n    title\n    body\n    link\n    readAt\n    createdAt\n  }\n"): (typeof documents)["\n  fragment NotificationFields on Notification {\n    id\n    kind\n    title\n    body\n    link\n    readAt\n    createdAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ChallengeRunFields on ChallengeRun {\n    id\n    matchId\n    startedByMe\n    iCompleted\n    partnerCompleted\n    completedAt\n    createdAt\n    myAnswers {\n      key\n      answer\n    }\n    partnerAnswers {\n      key\n      answer\n    }\n    challenge {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n      questions {\n        key\n        prompt\n        kind\n        options\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment ChallengeRunFields on ChallengeRun {\n    id\n    matchId\n    startedByMe\n    iCompleted\n    partnerCompleted\n    completedAt\n    createdAt\n    myAnswers {\n      key\n      answer\n    }\n    partnerAnswers {\n      key\n      answer\n    }\n    challenge {\n      id\n      slug\n      title\n      description\n      icon\n      audience\n      questions {\n        key\n        prompt\n        kind\n        options\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PushPublicKey {\n    pushPublicKey\n  }\n"): (typeof documents)["\n  query PushPublicKey {\n    pushPublicKey\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SavePushSubscription($input: PushSubscriptionInput!) {\n    savePushSubscription(input: $input)\n  }\n"): (typeof documents)["\n  mutation SavePushSubscription($input: PushSubscriptionInput!) {\n    savePushSubscription(input: $input)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemovePushSubscription($endpoint: String!) {\n    removePushSubscription(endpoint: $endpoint)\n  }\n"): (typeof documents)["\n  mutation RemovePushSubscription($endpoint: String!) {\n    removePushSubscription(endpoint: $endpoint)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendTestPush {\n    sendTestPush\n  }\n"): (typeof documents)["\n  mutation SendTestPush {\n    sendTestPush\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MySoftCash {\n    mySoftCash {\n      welcomeSeen\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      minimumSend\n      dailyCapPerPerson\n      nextRefillAt\n    }\n  }\n"): (typeof documents)["\n  query MySoftCash {\n    mySoftCash {\n      welcomeSeen\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      minimumSend\n      dailyCapPerPerson\n      nextRefillAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SoftCashPage {\n    mySoftCash {\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      nextRefillAt\n    }\n    mySoftCashRequests {\n      id\n      amount\n      note\n      createdAt\n      from {\n        id\n        gender\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCashHistory {\n      id\n      direction\n      amount\n      style\n      note\n      createdAt\n      counterpart {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    generous: softCashLeaderboard(board: GENEROUS) {\n      ...SoftCashRankingFields\n    }\n    adored: softCashLeaderboard(board: ADORED) {\n      ...SoftCashRankingFields\n    }\n  }\n"): (typeof documents)["\n  query SoftCashPage {\n    mySoftCash {\n      balance\n      totalSent\n      totalReceived\n      title\n      startingAmount\n      nextRefillAt\n    }\n    mySoftCashRequests {\n      id\n      amount\n      note\n      createdAt\n      from {\n        id\n        gender\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    mySoftCashHistory {\n      id\n      direction\n      amount\n      style\n      note\n      createdAt\n      counterpart {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        photos {\n          id\n          url\n        }\n      }\n    }\n    generous: softCashLeaderboard(board: GENEROUS) {\n      ...SoftCashRankingFields\n    }\n    adored: softCashLeaderboard(board: ADORED) {\n      ...SoftCashRankingFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment SoftCashRankingFields on SoftCashRanking {\n    rank\n    amount\n    title\n    profile {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n"): (typeof documents)["\n  fragment SoftCashRankingFields on SoftCashRanking {\n    rank\n    amount\n    title\n    profile {\n      id\n      displayName\n      avatarSeed\n      isPhotoVerified\n      photos {\n        id\n        url\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SoftCashPeople($search: String) {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          isPhotoVerified\n          city\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    searchMembers(search: $search, first: 30) {\n      nodes {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        city\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query SoftCashPeople($search: String) {\n    myMatches(first: 50) {\n      nodes {\n        id\n        mode\n        otherProfile {\n          id\n          displayName\n          avatarSeed\n          isPhotoVerified\n          city\n          photos {\n            id\n            url\n          }\n        }\n      }\n    }\n    searchMembers(search: $search, first: 30) {\n      nodes {\n        id\n        displayName\n        avatarSeed\n        isPhotoVerified\n        city\n        photos {\n          id\n          url\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestSoftCash($targetId: ID!, $amount: Float!, $note: String) {\n    requestSoftCash(targetId: $targetId, amount: $amount, note: $note)\n  }\n"): (typeof documents)["\n  mutation RequestSoftCash($targetId: ID!, $amount: Float!, $note: String) {\n    requestSoftCash(targetId: $targetId, amount: $amount, note: $note)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnswerSoftCashRequest($id: ID!, $accept: Boolean!) {\n    answerSoftCashRequest(id: $id, accept: $accept) {\n      balance\n    }\n  }\n"): (typeof documents)["\n  mutation AnswerSoftCashRequest($id: ID!, $accept: Boolean!) {\n    answerSoftCashRequest(id: $id, accept: $accept) {\n      balance\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MarkSoftCashWelcomeSeen {\n    markSoftCashWelcomeSeen\n  }\n"): (typeof documents)["\n  mutation MarkSoftCashWelcomeSeen {\n    markSoftCashWelcomeSeen\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SendSoftCash($recipientId: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) {\n    sendSoftCash(recipientId: $recipientId, amount: $amount, style: $style, note: $note) {\n      balance\n      totalSent\n      title\n    }\n  }\n"): (typeof documents)["\n  mutation SendSoftCash($recipientId: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) {\n    sendSoftCash(recipientId: $recipientId, amount: $amount, style: $style, note: $note) {\n      balance\n      totalSent\n      title\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Settings {\n    me {\n      ...ViewerFields\n      emailNotifications\n      privacy {\n        profileVisibility\n        showAge\n        showCity\n        vibeAnswersVisibility\n        loveDnaVisibility\n        allowGiftsFrom\n        allowCompliments\n        streaksEnabled\n        readReceipts\n        showOnlineStatus\n        shareLoveDnaPublicly\n        analyticsConsent\n      }\n      preferences {\n        mode\n        discoverable\n        minAge\n        maxAge\n        genders\n        maxDistanceKm\n        sameCountryOnly\n        acceptableIntentions\n      }\n      profile {\n        id\n        intentions\n        energyLevels\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n    blockedUsers {\n      userId\n      displayName\n      avatarSeed\n      blockedAt\n    }\n    myReports {\n      id\n      targetKind\n      reason\n      status\n      createdAt\n    }\n    safetyCheckins {\n      id\n      label\n      checkInAt\n      status\n      trustedContactName\n      hasTrustedContactEmail\n      confirmedAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n    safetyTips\n  }\n"): (typeof documents)["\n  query Settings {\n    me {\n      ...ViewerFields\n      emailNotifications\n      privacy {\n        profileVisibility\n        showAge\n        showCity\n        vibeAnswersVisibility\n        loveDnaVisibility\n        allowGiftsFrom\n        allowCompliments\n        streaksEnabled\n        readReceipts\n        showOnlineStatus\n        shareLoveDnaPublicly\n        analyticsConsent\n      }\n      preferences {\n        mode\n        discoverable\n        minAge\n        maxAge\n        genders\n        maxDistanceKm\n        sameCountryOnly\n        acceptableIntentions\n      }\n      profile {\n        id\n        intentions\n        energyLevels\n        datingEnabled\n        friendshipEnabled\n      }\n    }\n    blockedUsers {\n      userId\n      displayName\n      avatarSeed\n      blockedAt\n    }\n    myReports {\n      id\n      targetKind\n      reason\n      status\n      createdAt\n    }\n    safetyCheckins {\n      id\n      label\n      checkInAt\n      status\n      trustedContactName\n      hasTrustedContactEmail\n      confirmedAt\n    }\n    myVerification {\n      status\n      selfieSubmitted\n      poseHint\n      reviewNote\n      createdAt\n    }\n    safetyTips\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetEmailNotifications($enabled: Boolean!) {\n    setEmailNotifications(enabled: $enabled)\n  }\n"): (typeof documents)["\n  mutation SetEmailNotifications($enabled: Boolean!) {\n    setEmailNotifications(enabled: $enabled)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdatePrivacy($input: PrivacySettingsInput!) {\n    updatePrivacySettings(input: $input) {\n      profileVisibility\n      showAge\n      showCity\n      vibeAnswersVisibility\n      loveDnaVisibility\n      allowGiftsFrom\n      allowCompliments\n      streaksEnabled\n      readReceipts\n      showOnlineStatus\n      shareLoveDnaPublicly\n      analyticsConsent\n    }\n  }\n"): (typeof documents)["\n  mutation UpdatePrivacy($input: PrivacySettingsInput!) {\n    updatePrivacySettings(input: $input) {\n      profileVisibility\n      showAge\n      showCity\n      vibeAnswersVisibility\n      loveDnaVisibility\n      allowGiftsFrom\n      allowCompliments\n      streaksEnabled\n      readReceipts\n      showOnlineStatus\n      shareLoveDnaPublicly\n      analyticsConsent\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdatePreferences($input: DiscoveryPreferencesInput!) {\n    updateDatingPreferences(input: $input) {\n      mode\n      discoverable\n      minAge\n      maxAge\n      genders\n      maxDistanceKm\n      sameCountryOnly\n      acceptableIntentions\n    }\n  }\n"): (typeof documents)["\n  mutation UpdatePreferences($input: DiscoveryPreferencesInput!) {\n    updateDatingPreferences(input: $input) {\n      mode\n      discoverable\n      minAge\n      maxAge\n      genders\n      maxDistanceKm\n      sameCountryOnly\n      acceptableIntentions\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n"): (typeof documents)["\n  mutation BlockUser($userId: ID!) {\n    blockUser(userId: $userId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnblockUser($userId: ID!) {\n    unblockUser(userId: $userId)\n  }\n"): (typeof documents)["\n  mutation UnblockUser($userId: ID!) {\n    unblockUser(userId: $userId)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ReportUser($input: ReportUserInput!) {\n    reportUser(input: $input) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportActivity($activityId: ID!, $reason: ReportReason!, $details: String) {\n    reportActivity(activityId: $activityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation ReportActivity($activityId: ID!, $reason: ReportReason!, $details: String) {\n    reportActivity(activityId: $activityId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReportMessage($messageId: ID!, $reason: ReportReason!, $details: String) {\n    reportMessage(messageId: $messageId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation ReportMessage($messageId: ID!, $reason: ReportReason!, $details: String) {\n    reportMessage(messageId: $messageId, reason: $reason, details: $details) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteAccount($confirmation: String!) {\n    deleteAccount(confirmation: $confirmation)\n  }\n"): (typeof documents)["\n  mutation DeleteAccount($confirmation: String!) {\n    deleteAccount(confirmation: $confirmation)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ScheduleCheckin($input: SafetyCheckinInput!) {\n    scheduleSafetyCheckin(input: $input) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation ScheduleCheckin($input: SafetyCheckinInput!) {\n    scheduleSafetyCheckin(input: $input) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmCheckin($id: ID!) {\n    confirmSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ConfirmCheckin($id: ID!) {\n    confirmSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelCheckin($id: ID!) {\n    cancelSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation CancelCheckin($id: ID!) {\n    cancelSafetyCheckin(id: $id) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPhotoVerification {\n    requestPhotoVerification {\n      status\n      poseHint\n    }\n  }\n"): (typeof documents)["\n  mutation RequestPhotoVerification {\n    requestPhotoVerification {\n      status\n      poseHint\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitPhotoVerification($uploadToken: String!) {\n    submitPhotoVerification(uploadToken: $uploadToken) {\n      status\n      poseHint\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitPhotoVerification($uploadToken: String!) {\n    submitPhotoVerification(uploadToken: $uploadToken) {\n      status\n      poseHint\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminDashboard {\n    me {\n      id\n      role\n    }\n    adminStats {\n      totalUsers\n      activeUsers7d\n      newUsers7d\n      photoVerifiedUsers\n      pendingVerifications\n      openReports\n      openActivityReports\n      suspendedUsers\n      bannedUsers\n      giftsSent7d\n      activeSubscriptions\n      matches7d\n      messages7d\n      signupsByDay {\n        date\n        count\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminDashboard {\n    me {\n      id\n      role\n    }\n    adminStats {\n      totalUsers\n      activeUsers7d\n      newUsers7d\n      photoVerifiedUsers\n      pendingVerifications\n      openReports\n      openActivityReports\n      suspendedUsers\n      bannedUsers\n      giftsSent7d\n      activeSubscriptions\n      matches7d\n      messages7d\n      signupsByDay {\n        date\n        count\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminFinance {\n    adminGiftOverview {\n      totalSent\n      sent7d\n      topGifts {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    adminSubscriptionOverview {\n      paymentsConfigured\n      paymentsSucceeded30d\n      revenueKobo30d\n      activeByPlan {\n        plan\n        count\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminFinance {\n    adminGiftOverview {\n      totalSent\n      sent7d\n      topGifts {\n        count\n        gift {\n          id\n          name\n          icon\n          tone\n        }\n      }\n    }\n    adminSubscriptionOverview {\n      paymentsConfigured\n      paymentsSucceeded30d\n      revenueKobo30d\n      activeByPlan {\n        plan\n        count\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AdminUserFields on AdminUserSummary {\n    id\n    displayName\n    email\n    role\n    status\n    statusReason\n    photoVerified\n    reportsAgainst\n    createdAt\n    lastActiveAt\n    photoStrikes\n  }\n"): (typeof documents)["\n  fragment AdminUserFields on AdminUserSummary {\n    id\n    displayName\n    email\n    role\n    status\n    statusReason\n    photoVerified\n    reportsAgainst\n    createdAt\n    lastActiveAt\n    photoStrikes\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ModerationQueue($status: ReportStatus, $after: String) {\n    moderationQueue(status: $status, first: 20, after: $after) {\n      nodes {\n        id\n        targetKind\n        targetId\n        reason\n        details\n        status\n        createdAt\n        resolutionNote\n        contentPreview\n        priorReportsAgainstTarget\n        reporter {\n          ...AdminUserFields\n        }\n        targetUser {\n          ...AdminUserFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query ModerationQueue($status: ReportStatus, $after: String) {\n    moderationQueue(status: $status, first: 20, after: $after) {\n      nodes {\n        id\n        targetKind\n        targetId\n        reason\n        details\n        status\n        createdAt\n        resolutionNote\n        contentPreview\n        priorReportsAgainstTarget\n        reporter {\n          ...AdminUserFields\n        }\n        targetUser {\n          ...AdminUserFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewReport($reportId: ID!, $decision: ReportDecision!, $note: String!, $suspendDays: Int) {\n    reviewReport(reportId: $reportId, decision: $decision, note: $note, suspendDays: $suspendDays) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewReport($reportId: ID!, $decision: ReportDecision!, $note: String!, $suspendDays: Int) {\n    reviewReport(reportId: $reportId, decision: $decision, note: $note, suspendDays: $suspendDays) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminUsers($search: String, $status: AccountStatus, $after: String) {\n    me {\n      id\n      role\n    }\n    adminUsers(search: $search, status: $status, first: 25, after: $after) {\n      nodes {\n        ...AdminUserFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminUsers($search: String, $status: AccountStatus, $after: String) {\n    me {\n      id\n      role\n    }\n    adminUsers(search: $search, status: $status, first: 25, after: $after) {\n      nodes {\n        ...AdminUserFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SuspendUser($userId: ID!, $days: Int!, $reason: String!) {\n    suspendUser(userId: $userId, days: $days, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"): (typeof documents)["\n  mutation SuspendUser($userId: ID!, $days: Int!, $reason: String!) {\n    suspendUser(userId: $userId, days: $days, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BanUser($userId: ID!, $reason: String!) {\n    banUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"): (typeof documents)["\n  mutation BanUser($userId: ID!, $reason: String!) {\n    banUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestoreUser($userId: ID!, $reason: String!) {\n    restoreUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"): (typeof documents)["\n  mutation RestoreUser($userId: ID!, $reason: String!) {\n    restoreUser(userId: $userId, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetUserRole($userId: ID!, $role: UserRole!, $reason: String!) {\n    setUserRole(userId: $userId, role: $role, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"): (typeof documents)["\n  mutation SetUserRole($userId: ID!, $role: UserRole!, $reason: String!) {\n    setUserRole(userId: $userId, role: $role, reason: $reason) {\n      ...AdminUserFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query VerificationQueue {\n    verificationQueue {\n      id\n      kind\n      status\n      priority\n      poseHint\n      evidenceUrl\n      evidenceSeed\n      createdAt\n      user {\n        ...AdminUserFields\n      }\n    }\n  }\n"): (typeof documents)["\n  query VerificationQueue {\n    verificationQueue {\n      id\n      kind\n      status\n      priority\n      poseHint\n      evidenceUrl\n      evidenceSeed\n      createdAt\n      user {\n        ...AdminUserFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReviewVerification($recordId: ID!, $approve: Boolean!, $note: String!) {\n    reviewVerification(recordId: $recordId, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n"): (typeof documents)["\n  mutation ReviewVerification($recordId: ID!, $approve: Boolean!, $note: String!) {\n    reviewVerification(recordId: $recordId, approve: $approve, note: $note) {\n      id\n      status\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AuditLogs($after: String) {\n    auditLogs(first: 40, after: $after) {\n      nodes {\n        id\n        action\n        targetType\n        targetId\n        metadata\n        createdAt\n        actor {\n          id\n          displayName\n          role\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query AuditLogs($after: String) {\n    auditLogs(first: 40, after: $after) {\n      nodes {\n        id\n        action\n        targetType\n        targetId\n        metadata\n        createdAt\n        actor {\n          id\n          displayName\n          role\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminContent {\n    adminActivities {\n      id\n      title\n      description\n      city\n      status\n      startsAt\n      participantCount\n      host {\n        ...AdminUserFields\n      }\n    }\n    adminCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      createdAt\n      creator {\n        ...AdminUserFields\n      }\n    }\n    adminPhotoAlbums {\n      user {\n        ...AdminUserFields\n      }\n      strikes\n      photos {\n        id\n        url\n        createdAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query AdminContent {\n    adminActivities {\n      id\n      title\n      description\n      city\n      status\n      startsAt\n      participantCount\n      host {\n        ...AdminUserFields\n      }\n    }\n    adminCommunities {\n      id\n      name\n      description\n      city\n      memberCount\n      createdAt\n      creator {\n        ...AdminUserFields\n      }\n    }\n    adminPhotoAlbums {\n      user {\n        ...AdminUserFields\n      }\n      strikes\n      photos {\n        id\n        url\n        createdAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAttention {\n    adminAttention {\n      pendingVerifications\n      openReports\n    }\n  }\n"): (typeof documents)["\n  query AdminAttention {\n    adminAttention {\n      pendingVerifications\n      openReports\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyPhotoStrikes {\n    myPhotoStrikes {\n      count\n      limit\n      items {\n        id\n        label\n        note\n        createdAt\n      }\n    }\n  }\n"): (typeof documents)["\n  query MyPhotoStrikes {\n    myPhotoStrikes {\n      count\n      limit\n      items {\n        id\n        label\n        note\n        createdAt\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRemoveActivity($activityId: ID!, $reason: String!) {\n    adminRemoveActivity(activityId: $activityId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminRemoveActivity($activityId: ID!, $reason: String!) {\n    adminRemoveActivity(activityId: $activityId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminDeleteCommunity($communityId: ID!, $reason: String!) {\n    adminDeleteCommunity(communityId: $communityId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminDeleteCommunity($communityId: ID!, $reason: String!) {\n    adminDeleteCommunity(communityId: $communityId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminRemovePhoto($photoId: ID!, $category: PhotoRemovalCategory!, $note: String, $countsAsStrike: Boolean!) {\n    adminRemovePhoto(photoId: $photoId, category: $category, note: $note, countsAsStrike: $countsAsStrike) {\n      strikes\n      strikeLimit\n      banned\n    }\n  }\n"): (typeof documents)["\n  mutation AdminRemovePhoto($photoId: ID!, $category: PhotoRemovalCategory!, $note: String, $countsAsStrike: Boolean!) {\n    adminRemovePhoto(photoId: $photoId, category: $category, note: $note, countsAsStrike: $countsAsStrike) {\n      strikes\n      strikeLimit\n      banned\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminDeleteUser($userId: ID!, $reason: String!) {\n    adminDeleteUser(userId: $userId, reason: $reason)\n  }\n"): (typeof documents)["\n  mutation AdminDeleteUser($userId: ID!, $reason: String!) {\n    adminDeleteUser(userId: $userId, reason: $reason)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AdminSendAnnouncement($title: String!, $body: String!) {\n    adminSendAnnouncement(title: $title, body: $body)\n  }\n"): (typeof documents)["\n  mutation AdminSendAnnouncement($title: String!, $body: String!) {\n    adminSendAnnouncement(title: $title, body: $body)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query MyDataExport {\n    myDataExport\n  }\n"): (typeof documents)["\n  query MyDataExport {\n    myDataExport\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;