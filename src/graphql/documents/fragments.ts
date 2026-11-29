import { graphql } from "../generated";

/** Shared fragments: the single source of truth for what each UI surface needs. */

export const ProfileCardFields = graphql(`
  fragment ProfileCardFields on Profile {
    id
    displayName
    age
    city
    avatarSeed
    isPhotoVerified
    isDemo
    intentions
    datingEnabled
    friendshipEnabled
    lastActiveLabel
    photos {
      id
      url
      avatarSeed
    }
  }
`);

export const ProfileFullFields = graphql(`
  fragment ProfileFullFields on Profile {
    ...ProfileCardFields
    bio
    gender
    genderLabel
    pronouns
    occupation
    education
    countryCode
    energyLevels
    currentMode
    communicationStyle
    loveLanguages
    coreValues
    favouriteActivities
    voiceIntroUrl
    isMe
    interests {
      id
      slug
      name
      icon
      category
    }
    lifestyle {
      key
      value
    }
    prompts {
      key
      prompt
      answer
    }
    badges {
      key
      title
    }
    loveDna {
      archetype
      title
      tagline
      summary
      loveLanguages
      communicationStyle
      dimensions {
        key
        label
        score
      }
    }
    receivedGifts {
      count
      gift {
        id
        name
        icon
        tone
      }
    }
    relationship {
      likedByMe
      likesMe
      matchId
      matchMode
      conversationId
      blockedByMe
    }
  }
`);

export const ViewerFields = graphql(`
  fragment ViewerFields on Viewer {
    id
    email
    emailVerified
    phone
    phoneVerified
    role
    status
    statusReason
    suspendedUntil
    isDemo
    onboardingCompleted
    deletionRequestedAt
    profile {
      ...ProfileCardFields
      currentMode
      countryCode
    }
  }
`);

export const DiscoveryCardFields = graphql(`
  fragment DiscoveryCardFields on DiscoveryCard {
    mode
    availableModes
    strength
    reasons {
      kind
      label
    }
    sharedInterests {
      id
      name
      icon
    }
    profile {
      ...ProfileCardFields
      bio
      occupation
      energyLevels
      interests {
        id
        name
        icon
      }
      prompts {
        key
        prompt
        answer
      }
    }
  }
`);

export const MessageFields = graphql(`
  fragment MessageFields on Message {
    id
    conversationId
    senderId
    isMine
    kind
    body
    mediaUrl
    safetyTip
    createdAt
    deleted
    readByOthers
    gift {
      slug
      name
    }
    sender {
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

export const ActivityCardFields = graphql(`
  fragment ActivityCardFields on Activity {
    id
    title
    startsAt
    endsAt
    areaLabel
    city
    maxParticipants
    participantCount
    spotsLeft
    intention
    status
    isHost
    isParticipant
    myRequestStatus
    category {
      id
      slug
      name
      icon
      tone
    }
    host {
      id
      displayName
      avatarSeed
      isPhotoVerified
      photos {
        id
        url
      }
    }
  }
`);

export const GiftFields = graphql(`
  fragment GiftFields on Gift {
    id
    slug
    name
    description
    category
    isPremium
    priceLabel
    romantic
    icon
    tone
    animation
    weeklyAllowance
    available
    availabilityNote
  }
`);

export const MomentFields = graphql(`
  fragment MomentFields on Moment {
    id
    kind
    body
    mediaUrl
    visibility
    isStory
    expiresAt
    createdAt
    isMine
    myVote
    myReaction
    commentCount
    reactionCounts {
      reaction
      count
    }
    pollOptions {
      index
      label
      votes
    }
    author {
      id
      displayName
      avatarSeed
      isPhotoVerified
      isDemo
      photos {
        id
        url
      }
    }
    activity {
      id
      title
      startsAt
      areaLabel
    }
  }
`);

export const JourneyFields = graphql(`
  fragment JourneyFields on ConnectionJourney {
    matchId
    mode
    stage
    stageKey
    paused
    hiddenByMe
    relationshipStatus
    proposedStatus
    proposedByMe
    availableStatuses
    anniversaryOn
    remindersEnabled
    suggestions
    stages {
      stage
      key
      title
      description
      reached
    }
    milestones {
      key
      title
      description
      kind
      achieved
      achievedAt
      confirmedByMe
      confirmedByThem
    }
  }
`);

export const ChemistryFields = graphql(`
  fragment ChemistryFields on ChemistrySession {
    id
    stage
    stageNumber
    iAdvanced
    partnerAdvanced
    iRevealed
    partnerRevealed
    iAccepted
    partnerAccepted
    matchId
    matchingAnswers
    createdAt
    updatedAt
    partner {
      alias
      avatarSeed
      revealed
      sharedInterestCount
      isDemo
      profile {
        ...ProfileCardFields
        bio
      }
    }
    prompts {
      key
      prompt
      kind
      options
      optional
      myAnswer
      partnerAnswer
      partnerAnswered
    }
    history {
      key
      prompt
      myAnswer
      partnerAnswer
    }
  }
`);

export const NotificationFields = graphql(`
  fragment NotificationFields on Notification {
    id
    kind
    title
    body
    link
    readAt
    createdAt
  }
`);

export const ChallengeRunFields = graphql(`
  fragment ChallengeRunFields on ChallengeRun {
    id
    matchId
    startedByMe
    iCompleted
    partnerCompleted
    completedAt
    createdAt
    myAnswers {
      key
      answer
    }
    partnerAnswers {
      key
      answer
    }
    challenge {
      id
      slug
      title
      description
      icon
      audience
      questions {
        key
        prompt
        kind
        options
      }
    }
  }
`);
