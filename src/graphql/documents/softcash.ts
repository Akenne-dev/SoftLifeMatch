import { graphql } from "../generated";

export const MySoftCashQuery = graphql(`
  query MySoftCash {
    mySoftCash {
      welcomeSeen
      balance
      totalSent
      totalReceived
      title
      startingAmount
      minimumSend
      dailyCapPerPerson
      nextRefillAt
    }
  }
`);

export const SoftCashPageQuery = graphql(`
  query SoftCashPage {
    mySoftCash {
      balance
      totalSent
      totalReceived
      title
      startingAmount
      nextRefillAt
    }
    mySoftCashRequests {
      id
      amount
      note
      createdAt
      from {
        id
        gender
        displayName
        avatarSeed
        isPhotoVerified
        photos {
          id
          url
        }
      }
    }
    mySoftCashHistory {
      id
      direction
      amount
      style
      note
      createdAt
      counterpart {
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
    generous: softCashLeaderboard(board: GENEROUS) {
      ...SoftCashRankingFields
    }
    adored: softCashLeaderboard(board: ADORED) {
      ...SoftCashRankingFields
    }
  }
`);

export const SoftCashRankingFields = graphql(`
  fragment SoftCashRankingFields on SoftCashRanking {
    rank
    amount
    title
    profile {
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

export const SoftCashPeopleQuery = graphql(`
  query SoftCashPeople($search: String) {
    myMatches(first: 50) {
      nodes {
        id
        mode
        otherProfile {
          id
          displayName
          avatarSeed
          isPhotoVerified
          city
          photos {
            id
            url
          }
        }
      }
    }
    searchMembers(search: $search, first: 30) {
      nodes {
        id
        displayName
        avatarSeed
        isPhotoVerified
        city
        photos {
          id
          url
        }
      }
    }
  }
`);

export const RequestSoftCashMutation = graphql(`
  mutation RequestSoftCash($targetId: ID!, $amount: Float!, $note: String) {
    requestSoftCash(targetId: $targetId, amount: $amount, note: $note)
  }
`);

export const AnswerSoftCashRequestMutation = graphql(`
  mutation AnswerSoftCashRequest($id: ID!, $accept: Boolean!) {
    answerSoftCashRequest(id: $id, accept: $accept) {
      balance
    }
  }
`);

export const MarkSoftCashWelcomeSeenMutation = graphql(`
  mutation MarkSoftCashWelcomeSeen {
    markSoftCashWelcomeSeen
  }
`);

export const SendSoftCashMutation = graphql(`
  mutation SendSoftCash($recipientId: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) {
    sendSoftCash(recipientId: $recipientId, amount: $amount, style: $style, note: $note) {
      balance
      totalSent
      title
    }
  }
`);
