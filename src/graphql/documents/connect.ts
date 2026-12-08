import { graphql } from "../generated";

export const DiscoverQuery = graphql(`
  query Discover($mode: DiscoveryMode, $limit: Int, $filters: DiscoveryFilters) {
    discoverProfiles(mode: $mode, limit: $limit, filters: $filters) {
      mode
      poolExhausted
      notice
      cards {
        ...DiscoveryCardFields
      }
    }
  }
`);

export const SendLikeMutation = graphql(`
  mutation SendLike($input: SendLikeInput!) {
    sendLike(input: $input) {
      isNewMatch
      like {
        id
        mode
      }
      match {
        id
        mode
        conversationId
        otherProfile {
          id
          displayName
          avatarSeed
          photos {
            id
            url
          }
        }
      }
    }
  }
`);

export const PassProfileMutation = graphql(`
  mutation PassProfile($profileId: ID!, $mode: ConnectionMode!) {
    passProfile(profileId: $profileId, mode: $mode)
  }
`);

export const UndoLikeMutation = graphql(`
  mutation UndoLike($profileId: ID!, $mode: ConnectionMode!) {
    undoLike(profileId: $profileId, mode: $mode)
  }
`);

export const CompatibilityQuery = graphql(`
  query Compatibility($profileId: ID!, $mode: ConnectionMode) {
    compatibilityExplanation(profileId: $profileId, mode: $mode) {
      mode
      intentionCompatible
      intentionAlignment
      highlights
      differences
      disclaimer
      sharedInterests {
        id
        name
        icon
      }
    }
  }
`);

export const ProfileQuery = graphql(`
  query Profile($id: ID!) {
    profile(id: $id) {
      ...ProfileFullFields
      vibeAnswers(limit: 6) {
        choice
        answeredOn
        question {
          id
          prompt
          optionA
          optionB
          myChoice
        }
      }
    }
  }
`);

export const MatchesQuery = graphql(`
  query Matches {
    myMatches(first: 50) {
      nodes {
        id
        mode
        source
        createdAt
        unreadCount
        conversationId
        lastMessage {
          id
          body
          kind
          isMine
          createdAt
        }
        otherProfile {
          ...ProfileCardFields
        }
        journey {
          stage
          stageKey
          hiddenByMe
          relationshipStatus
        }
      }
    }
    received: myLikes(direction: RECEIVED, first: 50) {
      nodes {
        id
        mode
        comment
        createdAt
        profile {
          ...ProfileCardFields
          bio
        }
      }
    }
    sent: myLikes(direction: SENT, first: 50) {
      nodes {
        id
        mode
        createdAt
        profile {
          ...ProfileCardFields
        }
      }
    }
  }
`);

export const MatchDetailQuery = graphql(`
  query MatchDetail($id: ID!) {
    matchDetails(id: $id) {
      id
      mode
      source
      createdAt
      endedAt
      conversationId
      otherProfile {
        ...ProfileFullFields
      }
      journey {
        ...JourneyFields
      }
    }
    challengeRuns(matchId: $id) {
      ...ChallengeRunFields
    }
    challenges {
      id
      slug
      title
      description
      icon
      audience
    }
  }
`);

export const UnmatchMutation = graphql(`
  mutation Unmatch($matchId: ID!, $reason: String) {
    unmatch(matchId: $matchId, reason: $reason)
  }
`);

export const ConfirmMilestoneMutation = graphql(`
  mutation ConfirmMilestone($matchId: ID!, $key: MutualMilestoneKey!, $confirmed: Boolean!) {
    confirmMilestone(matchId: $matchId, key: $key, confirmed: $confirmed) {
      ...JourneyFields
    }
  }
`);

export const UpdateRelationshipStatusMutation = graphql(`
  mutation UpdateRelationshipStatus($matchId: ID!, $status: RelationshipStatus!) {
    updateRelationshipStatus(matchId: $matchId, status: $status) {
      ...JourneyFields
    }
  }
`);

export const RespondToRelationshipStatusMutation = graphql(`
  mutation RespondToRelationshipStatus($matchId: ID!, $accept: Boolean!) {
    respondToRelationshipStatus(matchId: $matchId, accept: $accept) {
      ...JourneyFields
    }
  }
`);

export const UpdateConnectionProgressMutation = graphql(`
  mutation UpdateConnectionProgress($matchId: ID!, $input: JourneySettingsInput!) {
    updateConnectionProgress(matchId: $matchId, input: $input) {
      ...JourneyFields
    }
  }
`);

export const StartChallengeMutation = graphql(`
  mutation StartChallenge($challengeId: ID!, $matchId: ID!) {
    startChallenge(challengeId: $challengeId, matchId: $matchId) {
      ...ChallengeRunFields
    }
  }
`);

export const CompleteChallengeMutation = graphql(`
  mutation CompleteChallenge($runId: ID!, $answers: [ChallengeAnswerInput!]!) {
    completeChallenge(runId: $runId, answers: $answers) {
      ...ChallengeRunFields
    }
  }
`);

export const ConversationsQuery = graphql(`
  query Conversations {
    conversations(first: 50) {
      nodes {
        id
        kind
        title
        unreadCount
        closed
        matchMode
        imageUrl
        updatedAt
        otherProfile {
          ...ProfileCardFields
        }
        lastMessage {
          id
          body
          kind
          isMine
          createdAt
          deleted
        }
      }
    }
  }
`);

export const ConversationQuery = graphql(`
  query Conversation($id: ID!, $before: String) {
    conversation(id: $id) {
      id
      kind
      title
      closed
      canSend
      matchId
      matchMode
      activityId
      hostId
      slowReveal
      revealProgress
      twoTruths {
        ...TwoTruthsFields
      }
      otherProfile {
        ...ProfileCardFields
      }
      members {
        userId
        isMe
        profile {
          id
          displayName
          avatarSeed
          photos {
            id
            url
          }
        }
      }
    }
    messages(conversationId: $id, first: 40, before: $before) {
      nodes {
        ...MessageFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const SendMessageMutation = graphql(`
  mutation SendMessage($input: SendMessageInput!) {
    sendMessage(input: $input) {
      ...MessageFields
    }
  }
`);

export const MarkReadMutation = graphql(`
  mutation MarkRead($conversationId: ID!) {
    markMessageRead(conversationId: $conversationId)
  }
`);

export const DeleteMessageMutation = graphql(`
  mutation DeleteMessage($messageId: ID!) {
    deleteMessage(messageId: $messageId)
  }
`);

export const SetTypingMutation = graphql(`
  mutation SetTyping($conversationId: ID!, $typing: Boolean!) {
    setTyping(conversationId: $conversationId, typing: $typing)
  }
`);

export const MessageReceivedSubscription = graphql(`
  subscription MessageReceived($conversationId: ID) {
    messageReceived(conversationId: $conversationId) {
      ...MessageFields
    }
  }
`);

export const TypingStatusSubscription = graphql(`
  subscription TypingStatus($conversationId: ID!) {
    typingStatus(conversationId: $conversationId) {
      typing
      profile {
        id
        displayName
      }
    }
  }
`);

export const ActivitiesQuery = graphql(`
  query Activities($filter: ActivityFilter, $after: String) {
    activityCategories {
      id
      slug
      name
      icon
      tone
    }
    activities(filter: $filter, first: 18, after: $after) {
      nodes {
        ...ActivityCardFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
    myActivities {
      ...ActivityCardFields
    }
    discoverCommunities {
      id
      name
      description
      city
      memberCount
      isMember
      isMine
      conversationId
      creator {
        id
        displayName
      }
      category {
        icon
        tone
      }
    }
  }
`);

export const ActivityDetailQuery = graphql(`
  query ActivityDetail($id: ID!) {
    activity(id: $id) {
      ...ActivityCardFields
      description
      conversationId
      safetyTips
      cancelReason
      participants {
        ...ProfileCardFields
      }
      pendingRequests {
        id
        message
        createdAt
        profile {
          ...ProfileCardFields
        }
      }
    }
  }
`);

export const ActivityCategoriesQuery = graphql(`
  query ActivityCategories {
    activityCategories {
      id
      name
      icon
      tone
    }
    me {
      id
      profile {
        id
        city
        countryCode
        datingEnabled
      }
    }
  }
`);

export const CreateActivityMutation = graphql(`
  mutation CreateActivity($input: ActivityInput!) {
    createActivity(input: $input) {
      id
    }
  }
`);

export const UpdateActivityMutation = graphql(`
  mutation UpdateActivity($id: ID!, $input: ActivityInput!) {
    updateActivity(id: $id, input: $input) {
      id
    }
  }
`);

export const SetAnniversaryMutation = graphql(`
  mutation SetAnniversary($matchId: ID!, $date: Date) {
    setAnniversary(matchId: $matchId, date: $date) {
      ...JourneyFields
    }
  }
`);

export const RequestToJoinMutation = graphql(`
  mutation RequestToJoin($activityId: ID!, $message: String) {
    requestToJoinActivity(activityId: $activityId, message: $message) {
      id
      myRequestStatus
    }
  }
`);

export const WithdrawRequestMutation = graphql(`
  mutation WithdrawRequest($activityId: ID!) {
    withdrawActivityRequest(activityId: $activityId) {
      id
      myRequestStatus
    }
  }
`);

export const ApproveRequestMutation = graphql(`
  mutation ApproveRequest($requestId: ID!) {
    approveActivityRequest(requestId: $requestId) {
      id
      participantCount
      spotsLeft
      status
    }
  }
`);

export const DeclineRequestMutation = graphql(`
  mutation DeclineRequest($requestId: ID!) {
    declineActivityRequest(requestId: $requestId) {
      id
    }
  }
`);

export const LeaveActivityMutation = graphql(`
  mutation LeaveActivity($activityId: ID!) {
    leaveActivity(activityId: $activityId) {
      id
      isParticipant
    }
  }
`);

export const CancelActivityMutation = graphql(`
  mutation CancelActivity($activityId: ID!, $reason: String!) {
    cancelActivity(activityId: $activityId, reason: $reason) {
      id
      status
    }
  }
`);

export const CreateCommunityMutation = graphql(`
  mutation CreateCommunity($input: CommunityInput!) {
    createCommunity(input: $input) {
      id
      name
      conversationId
    }
  }
`);

export const DeleteCommunityMutation = graphql(`
  mutation DeleteCommunity($communityId: ID!) {
    deleteCommunity(communityId: $communityId)
  }
`);

export const ReportCommunityMutation = graphql(`
  mutation ReportCommunity($communityId: ID!, $reason: ReportReason!, $details: String) {
    reportCommunity(communityId: $communityId, reason: $reason, details: $details) {
      id
    }
  }
`);

export const JoinCommunityMutation = graphql(`
  mutation JoinCommunity($communityId: ID!) {
    joinCommunity(communityId: $communityId) {
      id
      isMember
      memberCount
      conversationId
    }
  }
`);

export const LeaveCommunityMutation = graphql(`
  mutation LeaveCommunity($communityId: ID!) {
    leaveCommunity(communityId: $communityId) {
      id
      isMember
      memberCount
      conversationId
    }
  }
`);

export const MatchCelebrationQuery = graphql(`
  query MatchCelebration($id: ID!) {
    matchDetails(id: $id) {
      id
      mode
      conversationId
      otherProfile {
        id
        displayName
        avatarSeed
        photos {
          id
          url
        }
      }
    }
  }
`);

export const SearchMembersQuery = graphql(`
  query SearchMembers($search: String, $city: String, $first: Int) {
    searchMembers(search: $search, city: $city, first: $first) {
      hasMore
      nodes {
        id
        displayName
        age
        city
        avatarSeed
        isPhotoVerified
        photos {
          id
          url
        }
      }
    }
  }
`);

export const EditMessageMutation = graphql(`
  mutation EditMessage($messageId: ID!, $body: String!) {
    editMessage(messageId: $messageId, body: $body) {
      ...MessageFields
    }
  }
`);

export const SetProfileLikeMutation = graphql(`
  mutation SetProfileLike($profileId: ID!, $liked: Boolean!) {
    setProfileLike(profileId: $profileId, liked: $liked) {
      id
      likeCount
      likedByViewer
    }
  }
`);

export const DiscoverInterestsQuery = graphql(`
  query DiscoverInterests {
    interests {
      id
      name
      icon
      category
    }
  }
`);

export const DiscoverActivitiesQuery = graphql(`
  query DiscoverActivities {
    discoverActivities(first: 3) {
      ...ActivityCardFields
    }
  }
`);
