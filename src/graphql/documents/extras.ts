import { graphql } from "../generated";

export const OwambeQuery = graphql(`
  query Owambe {
    owambe {
      live
      startsAt
      endsAt
      bonusAmount
      canClaimBonus
    }
  }
`);

export const ClaimOwambeBonusMutation = graphql(`
  mutation ClaimOwambeBonus {
    claimOwambeBonus
  }
`);

export const GoldenHourQuery = graphql(`
  query GoldenHour {
    goldenHour {
      revealed
      revealAt
      closesAt
    }
  }
`);

export const ShopQuery = graphql(`
  query Shop {
    mySoftCash {
      balance
    }
    shopItems {
      key
      name
      description
      priceKobo
      priceLabel
      purchasable
      owned
      equipped
    }
  }
`);

export const BuyShopItemMutation = graphql(`
  mutation BuyShopItem($key: String!) {
    buyShopItem(key: $key) {
      authorizationUrl
      reference
    }
  }
`);

export const EquipShopItemMutation = graphql(`
  mutation EquipShopItem($key: String) {
    equipShopItem(key: $key)
  }
`);

export const WeeklyWrappedQuery = graphql(`
  query WeeklyWrapped {
    weeklyWrapped {
      name
      streak
      likesReceived
      matchesMade
      messagesSent
      vibeAnswers
      giftsReceived
      dashedOut
      dashedIn
      title
    }
  }
`);

export const DateSpotsQuery = graphql(`
  query DateSpots($city: String) {
    dateSpots(city: $city) {
      name
      area
      kind
      note
    }
  }
`);

export const DateBetQuery = graphql(`
  query DateBet($matchId: ID!) {
    dateBet(matchId: $matchId) {
      id
      matchId
      amount
      status
      proposedByMe
      iPaid
    }
  }
`);

export const ProposeDateBetMutation = graphql(`
  mutation ProposeDateBet($matchId: ID!, $amount: Float!) {
    proposeDateBet(matchId: $matchId, amount: $amount) {
      id
      status
    }
  }
`);

export const AnswerDateBetMutation = graphql(`
  mutation AnswerDateBet($id: ID!, $accept: Boolean!) {
    answerDateBet(id: $id, accept: $accept) {
      id
      status
      iPaid
    }
  }
`);

export const WriteVouchMutation = graphql(`
  mutation WriteVouch($subjectId: ID!, $body: String!) {
    writeVouch(subjectId: $subjectId, body: $body) {
      id
    }
  }
`);

export const RemoveVouchMutation = graphql(`
  mutation RemoveVouch($id: ID!) {
    removeVouch(id: $id)
  }
`);

export const SetMoodMutation = graphql(`
  mutation SetMood($mood: String) {
    setMood(mood: $mood)
  }
`);

export const SetSlowRevealMutation = graphql(`
  mutation SetSlowReveal($matchId: ID!, $enabled: Boolean!) {
    setSlowReveal(matchId: $matchId, enabled: $enabled)
  }
`);

export const SaveVoiceIntroMutation = graphql(`
  mutation SaveVoiceIntro($uploadToken: String!) {
    saveVoiceIntro(uploadToken: $uploadToken)
  }
`);

export const RemoveVoiceIntroMutation = graphql(`
  mutation RemoveVoiceIntro {
    removeVoiceIntro
  }
`);

export const TwoTruthsFields = graphql(`
  fragment TwoTruthsFields on TwoTruthsGame {
    id
    authorName
    authorIsMe
    statements
    done
    lieIndex
    myGuess
    guessedRight
  }
`);

export const StartTwoTruthsMutation = graphql(`
  mutation StartTwoTruths($conversationId: ID!, $statements: [String!]!, $lieIndex: Int!) {
    startTwoTruths(conversationId: $conversationId, statements: $statements, lieIndex: $lieIndex) {
      ...TwoTruthsFields
    }
  }
`);

export const GuessTwoTruthsMutation = graphql(`
  mutation GuessTwoTruths($id: ID!, $guess: Int!) {
    guessTwoTruths(id: $id, guess: $guess) {
      ...TwoTruthsFields
    }
  }
`);

export const SaveCoverPhotoMutation = graphql(`
  mutation SaveCoverPhoto($uploadToken: String!) {
    saveCoverPhoto(uploadToken: $uploadToken)
  }
`);

export const RemoveCoverPhotoMutation = graphql(`
  mutation RemoveCoverPhoto {
    removeCoverPhoto
  }
`);
