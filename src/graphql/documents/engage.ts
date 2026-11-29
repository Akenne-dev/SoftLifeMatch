import { graphql } from "../generated";

export const ChemistryQuery = graphql(`
  query Chemistry {
    chemistryQueued
    chemistrySessions {
      ...ChemistryFields
    }
  }
`);

export const ChemistrySessionQuery = graphql(`
  query ChemistrySession($id: ID!) {
    chemistrySession(id: $id) {
      ...ChemistryFields
    }
  }
`);

export const StartChemistryMutation = graphql(`
  mutation StartChemistry {
    startChemistrySession {
      queued
      message
      session {
        id
      }
    }
  }
`);

export const LeaveChemistryQueueMutation = graphql(`
  mutation LeaveChemistryQueue {
    leaveChemistryQueue
  }
`);

export const SubmitChemistryAnswerMutation = graphql(`
  mutation SubmitChemistryAnswer($sessionId: ID!, $questionKey: String!, $answer: String!) {
    submitChemistryAnswer(sessionId: $sessionId, questionKey: $questionKey, answer: $answer) {
      ...ChemistryFields
    }
  }
`);

export const AdvanceChemistryMutation = graphql(`
  mutation AdvanceChemistry($sessionId: ID!) {
    advanceChemistryStage(sessionId: $sessionId) {
      ...ChemistryFields
    }
  }
`);

export const RevealProfileMutation = graphql(`
  mutation RevealProfile($sessionId: ID!) {
    revealProfile(sessionId: $sessionId) {
      ...ChemistryFields
    }
  }
`);

export const AcceptChemistryMutation = graphql(`
  mutation AcceptChemistry($sessionId: ID!) {
    acceptChemistryConnection(sessionId: $sessionId) {
      ...ChemistryFields
    }
  }
`);

export const EndChemistryMutation = graphql(`
  mutation EndChemistry($sessionId: ID!) {
    endChemistrySession(sessionId: $sessionId)
  }
`);

export const MomentsQuery = graphql(`
  query Moments($scope: MomentScope, $after: String) {
    moments(scope: $scope, first: 15, after: $after) {
      nodes {
        ...MomentFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
    stories {
      ...MomentFields
    }
  }
`);

export const MomentCommentsQuery = graphql(`
  query MomentComments($id: ID!) {
    moment(id: $id) {
      id
      comments(first: 50) {
        id
        body
        isMine
        createdAt
        author {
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

export const CreateMomentMutation = graphql(`
  mutation CreateMoment($input: CreateMomentInput!) {
    createMoment(input: $input) {
      ...MomentFields
    }
  }
`);

export const ReactToMomentMutation = graphql(`
  mutation ReactToMoment($momentId: ID!, $reaction: Reaction) {
    reactToMoment(momentId: $momentId, reaction: $reaction) {
      id
      myReaction
      reactionCounts {
        reaction
        count
      }
    }
  }
`);

export const CommentOnMomentMutation = graphql(`
  mutation CommentOnMoment($momentId: ID!, $body: String!) {
    commentOnMoment(momentId: $momentId, body: $body) {
      id
    }
  }
`);

export const VoteInPollMutation = graphql(`
  mutation VoteInPoll($momentId: ID!, $optionIndex: Int!) {
    voteInPoll(momentId: $momentId, optionIndex: $optionIndex) {
      id
      myVote
      pollOptions {
        index
        label
        votes
      }
    }
  }
`);

export const DeleteMomentMutation = graphql(`
  mutation DeleteMoment($momentId: ID!) {
    deleteMoment(momentId: $momentId)
  }
`);

export const ReportMomentMutation = graphql(`
  mutation ReportMoment($momentId: ID!, $reason: ReportReason!, $details: String) {
    reportMoment(momentId: $momentId, reason: $reason, details: $details) {
      id
    }
  }
`);

export const GiftsQuery = graphql(`
  query Gifts {
    giftCatalogue {
      ...GiftFields
    }
    myGiftInventory {
      canClaimWeekly
      nextClaimAt
      weeklyAllowanceTotal
      items {
        quantity
        gift {
          ...GiftFields
        }
      }
    }
    giftHistory(first: 30) {
      nodes {
        id
        message
        direction
        showOnProfile
        createdAt
        gift {
          ...GiftFields
        }
        counterpart {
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
    myMatches(first: 50) {
      nodes {
        id
        mode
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

export const ClaimWeeklyGiftsMutation = graphql(`
  mutation ClaimWeeklyGifts {
    claimWeeklyGifts {
      canClaimWeekly
      nextClaimAt
      items {
        quantity
        gift {
          id
        }
      }
    }
  }
`);

export const SendGiftMutation = graphql(`
  mutation SendGift($input: SendGiftInput!) {
    sendGift(input: $input) {
      id
      gift {
        id
        name
        icon
        tone
        animation
      }
    }
  }
`);

export const ReceiveGiftMutation = graphql(`
  mutation ReceiveGift($transactionId: ID!, $showOnProfile: Boolean!) {
    receiveGift(transactionId: $transactionId, showOnProfile: $showOnProfile) {
      id
      showOnProfile
    }
  }
`);

export const LoveDnaQuery = graphql(`
  query LoveDna {
    loveDnaQuestions {
      id
      key
      section
      prompt
      kind
      max
      minLabel
      maxLabel
      choices {
        value
        label
      }
    }
    myLoveDnaAnswers {
      questionId
      value
      values
      scale
    }
    myLoveDna {
      archetype
      title
      tagline
      summary
      loveLanguages
      communicationStyle
      shareUrl
      computedAt
      dimensions {
        key
        label
        score
      }
    }
    me {
      id
      privacy {
        loveDnaVisibility
        shareLoveDnaPublicly
      }
      profile {
        id
        displayName
        avatarSeed
      }
    }
  }
`);

export const SubmitLoveDnaAnswersMutation = graphql(`
  mutation SubmitLoveDnaAnswers($answers: [LoveDnaAnswerInput!]!) {
    submitLoveDnaAnswers(answers: $answers) {
      questionId
    }
  }
`);

export const CalculateLoveDnaMutation = graphql(`
  mutation CalculateLoveDna {
    calculateLoveDna {
      archetype
      title
    }
  }
`);

export const UpdateLoveDnaPrivacyMutation = graphql(`
  mutation UpdateLoveDnaPrivacy($visibility: SectionVisibility!, $sharePublicly: Boolean!) {
    updateLoveDnaPrivacy(visibility: $visibility, sharePublicly: $sharePublicly) {
      loveDnaVisibility
      shareLoveDnaPublicly
    }
  }
`);

export const PublicLoveDnaQuery = graphql(`
  query PublicLoveDna($slug: String!) {
    publicLoveDna(slug: $slug) {
      displayName
      avatarSeed
      result {
        archetype
        title
        tagline
        summary
        loveLanguages
        dimensions {
          key
          label
          score
        }
      }
    }
  }
`);

export const VibeCheckQuery = graphql(`
  query VibeCheck {
    dailyVibeCheck {
      date
      completed
      questions {
        id
        prompt
        optionA
        optionB
        category
        myChoice
        stats {
          totalAnswers
          percentA
          percentB
        }
      }
      streak {
        currentCount
        longestCount
        activeToday
      }
    }
    myStreaks {
      kind
      currentCount
      longestCount
      activeToday
    }
  }
`);

export const AnswerVibeCheckMutation = graphql(`
  mutation AnswerVibeCheck($questionId: ID!, $choice: VibeChoice!) {
    answerVibeCheck(questionId: $questionId, choice: $choice) {
      reward
      question {
        id
        myChoice
        stats {
          totalAnswers
          percentA
          percentB
        }
      }
      streak {
        currentCount
        longestCount
        activeToday
      }
    }
  }
`);

export const GenerateBioMutation = graphql(`
  mutation GenerateBio($input: BioSuggestionInput!) {
    generateBioSuggestions(input: $input) {
      suggestions
      source
      notice
    }
  }
`);

export const ConversationStartersMutation = graphql(`
  mutation ConversationStarters($matchId: ID!) {
    generateConversationStarters(matchId: $matchId) {
      suggestions
      source
      notice
    }
  }
`);

export const DateIdeasMutation = graphql(`
  mutation DateIdeas($input: DateIdeasInput!) {
    suggestDateIdeas(input: $input) {
      suggestions
      source
      notice
    }
  }
`);

export const ExplainCompatibilityMutation = graphql(`
  mutation ExplainCompatibility($profileId: ID!) {
    explainCompatibility(profileId: $profileId) {
      suggestions
      source
      notice
    }
  }
`);

export const CupidQuery = graphql(`
  query Cupid {
    appConfig {
      aiConfigured
    }
    me {
      id
      profile {
        id
        bio
        city
      }
    }
    myMatches(first: 50) {
      nodes {
        id
        mode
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

export const DoubleDatesQuery = graphql(`
  query DoubleDates {
    myDoubleDateGroups {
      id
      name
      bio
      city
      status
      isMine
      members {
        status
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
    discoverDoubleDateGroups {
      id
      name
      bio
      city
      likedByMyGroup
      members {
        status
        profile {
          id
          displayName
          avatarSeed
          age
          photos {
            id
            url
          }
        }
      }
    }
    doubleDateMatches {
      id
      conversationId
      createdAt
      groups {
        id
        name
      }
    }
    doubleDateFriendOptions {
      id
      displayName
      avatarSeed
      photos {
        id
        url
      }
    }
  }
`);

export const CreateDoubleDateGroupMutation = graphql(`
  mutation CreateDoubleDateGroup($input: CreateDoubleDateGroupInput!) {
    createDoubleDateGroup(input: $input) {
      id
    }
  }
`);

export const RespondDoubleDateMutation = graphql(`
  mutation RespondDoubleDate($groupId: ID!, $accept: Boolean!) {
    respondToDoubleDateInvite(groupId: $groupId, accept: $accept) {
      id
      status
    }
  }
`);

export const LikeDoubleDateGroupMutation = graphql(`
  mutation LikeDoubleDateGroup($fromGroupId: ID!, $toGroupId: ID!) {
    likeDoubleDateGroup(fromGroupId: $fromGroupId, toGroupId: $toGroupId) {
      matched
      match {
        id
        conversationId
      }
    }
  }
`);

export const LeaveDoubleDateGroupMutation = graphql(`
  mutation LeaveDoubleDateGroup($groupId: ID!) {
    leaveDoubleDateGroup(groupId: $groupId)
  }
`);

export const MyProfileQuery = graphql(`
  query MyProfile {
    me {
      id
      profile {
        ...ProfileFullFields
      }
      profileCompletion {
        percent
        missing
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
    myAchievements {
      key
      title
      description
      icon
      progress
      target
      earned
    }
    myCompliments {
      id
      body
      createdAt
    }
    myVerification {
      status
      poseHint
      reviewNote
      createdAt
    }
  }
`);

export const UpdateProfileMutation = graphql(`
  mutation UpdateProfile($input: UpdateProfileInput!) {
    updateProfile(input: $input) {
      ...ProfileFullFields
    }
  }
`);

export const SetIntentionsMutation = graphql(`
  mutation SetIntentions($intentions: [Intention!]!, $energyLevels: [Int!]!) {
    setIntentions(intentions: $intentions, energyLevels: $energyLevels) {
      id
      intentions
      energyLevels
    }
  }
`);

export const SetInterestsMutation = graphql(`
  mutation SetInterests($interestIds: [ID!]!) {
    setInterests(interestIds: $interestIds) {
      id
      interests {
        id
        name
        icon
      }
    }
  }
`);

export const UpsertPromptsMutation = graphql(`
  mutation UpsertPrompts($prompts: [PromptInput!]!) {
    upsertPrompts(prompts: $prompts) {
      id
      prompts {
        key
        prompt
        answer
      }
    }
  }
`);

export const CreateUploadMutation = graphql(`
  mutation CreateUpload($input: UploadRequestInput!) {
    createUpload(input: $input) {
      uploadUrl
      method
      token
      maxBytes
      headers {
        name
        value
      }
    }
  }
`);

export const UploadProfilePhotoMutation = graphql(`
  mutation UploadProfilePhoto($uploadToken: String!) {
    uploadProfilePhoto(uploadToken: $uploadToken) {
      id
      url
    }
  }
`);

export const RemoveProfilePhotoMutation = graphql(`
  mutation RemoveProfilePhoto($photoId: ID!) {
    removeProfilePhoto(photoId: $photoId)
  }
`);

export const SetVoiceIntroMutation = graphql(`
  mutation SetVoiceIntro($uploadToken: String) {
    setVoiceIntro(uploadToken: $uploadToken) {
      id
      voiceIntroUrl
    }
  }
`);

export const DeleteCommentMutation = graphql(`
  mutation DeleteComment($commentId: ID!) {
    deleteComment(commentId: $commentId)
  }
`);

export const HideComplimentMutation = graphql(`
  mutation HideCompliment($id: ID!, $report: Boolean) {
    hideCompliment(id: $id, report: $report)
  }
`);

export const SendComplimentMutation = graphql(`
  mutation SendCompliment($profileId: ID!, $body: String!) {
    sendCompliment(profileId: $profileId, body: $body)
  }
`);

export const PremiumQuery = graphql(`
  query Premium {
    appConfig {
      paymentsConfigured
    }
    subscriptionPlans {
      id
      code
      name
      description
      priceLabel
      features
      purchasable
    }
    subscriptionStatus {
      status
      isPaid
      currentPeriodEnd
      plan {
        id
        code
        name
      }
    }
    paymentHistory {
      id
      reference
      amountLabel
      status
      planName
      createdAt
    }
  }
`);

export const CreateCheckoutMutation = graphql(`
  mutation CreateCheckout($planCode: PlanCode!) {
    createCheckout(planCode: $planCode) {
      authorizationUrl
      reference
    }
  }
`);
