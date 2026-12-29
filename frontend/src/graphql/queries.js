import { gql } from '@apollo/client';

// ─── Fragments ────────────────────────────────────────

export const CARD_FIELDS = gql`
  fragment CardFields on Card {
    suit
    rank
  }
`;

export const PLAYER_FIELDS = gql`
  fragment PlayerFields on Player {
    id
    name
    username
    hand {
      ...CardFields
    }
    chips
    isActive
    currentBet
    hasFolded
    lastWinAmount
    isSittingOut
    isBot
    botDifficulty
    bestHand {
      rank
      highCards {
        ...CardFields
      }
    }
    timeBankMs
    isAllIn
    avatar
    autoAction
    autoCallAmount
    autoRebuy
    sitOutNextHand
  }
  ${CARD_FIELDS}
`;

export const GAME_FIELDS = gql`
  fragment GameFields on Game {
    id
    players {
      ...PlayerFields
    }
    communityCards {
      ...CardFields
    }
    pot
    pots {
      amount
      eligiblePlayerIds
    }
    status
    currentBettingRound {
      bets
      roundType
    }
    dealerPosition
    currentPlayerIndex
    currentBet
    minRaiseAmount
    smallBlindAmount
    bigBlindAmount
    smallBlindUserId
    bigBlindUserId
    lastActions
    playerActionTimeoutSeconds
    currentPlayerActionDeadline
    maxPlayers
    playerCount
    isGameFull
    code
    hostUsername
    publicTable
    paused
    ending
    nextSmallBlind
    nextBigBlind
    usingTimeBank
    createdAt
    updatedAt
  }
  ${PLAYER_FIELDS}
`;

// ─── Queries ──────────────────────────────────────────

export const GET_ME = gql`
  query GetMe {
    me {
      id
      name
      username
      email
      avatarUrl
      roles
      handsPlayed
      handsWon
      winRate
      netProfit
    }
  }
`;

export const GET_GAMES = gql`
  query GetGames {
    games {
      id
      status
      playerCount
      maxPlayers
      smallBlindAmount
      bigBlindAmount
      pot
      createdAt
      isYourGame
    }
  }
`;

export const TABLE_BY_CODE = gql`
  query TableByCode($code: String!) {
    tableByCode(code: $code) {
      id
      code
      hostName
      smallBlindAmount
      bigBlindAmount
      playerCount
      maxPlayers
      isYourGame
      players {
        name
        avatar
        isBot
      }
    }
  }
`;

export const GET_GAME = gql`
  query GetGame($id: ID!) {
    game(id: $id) {
      ...GameFields
    }
  }
  ${GAME_FIELDS}
`;

export const GET_GAME_FOR_PLAYER = gql`
  query GetGameForPlayer($gameId: ID!) {
    gameForPlayer(gameId: $gameId) {
      ...GameFields
    }
  }
  ${GAME_FIELDS}
`;

export const GET_GAME_EVENTS = gql`
  query GetGameEvents($gameId: ID!) {
    gameEvents(gameId: $gameId) {
      id
      gameId
      timestamp
      eventType
      eventData
    }
  }
`;

// ─── Clubs and nights ─────────────────────────────────

const TABLE_FIELDS = gql`
  fragment TableFields on TablePreview {
    id
    code
    hostName
    smallBlindAmount
    bigBlindAmount
    playerCount
    maxPlayers
    isYourGame
    players {
      name
      avatar
      isBot
    }
  }
`;

export const CLUB_FIELDS = gql`
  fragment ClubFields on Club {
    id
    name
    joinCode
    isOwner
    members {
      id
      name
      avatar
      isOwner
      isYou
    }
    liveTables {
      ...TableFields
    }
  }
  ${TABLE_FIELDS}
`;

const NIGHT_FIELDS = gql`
  fragment NightFields on Night {
    id
    clubId
    startedAt
    endedAt
    hands
    smallBlindAmount
    bigBlindAmount
    biggestPot
    biggestPotBy
    bestHand {
      rank
      highCards {
        ...CardFields
      }
    }
    bestHandBy
    canSaveAsClub
    results {
      name
      avatar
      isBot
      isYou
      buyIns
      chips
      net
      handsPlayed
      handsWon
    }
  }
  ${CARD_FIELDS}
`;

export const MY_CLUBS = gql`
  query MyClubs {
    myClubs {
      ...ClubFields
    }
  }
  ${CLUB_FIELDS}
`;

export const MY_NIGHTS = gql`
  query MyNights {
    myNights {
      ...NightFields
    }
  }
  ${NIGHT_FIELDS}
`;

export const NIGHT = gql`
  query Night($id: ID!) {
    night(id: $id) {
      ...NightFields
    }
  }
  ${NIGHT_FIELDS}
`;

export const CLUB_PAGE = gql`
  query ClubPage($id: ID!, $days: Int) {
    club(id: $id) {
      ...ClubFields
    }
    clubNights(clubId: $id) {
      ...NightFields
    }
    leaderboard(clubId: $id, days: $days) {
      name
      avatar
      isYou
      nights
      net
      bestNight
    }
  }
  ${CLUB_FIELDS}
  ${NIGHT_FIELDS}
`;

export const CLUB_BY_CODE = gql`
  query ClubByCode($code: String!) {
    clubByCode(code: $code) {
      id
      name
      memberCount
      isMember
    }
  }
`;

export const HANDS = gql`
  query Hands($gameId: ID!, $before: Int) {
    hands(gameId: $gameId, before: $before) {
      number
      endedAt
      board {
        ...CardFields
      }
      pot
      players {
        name
        avatar
        isYou
        cards {
          ...CardFields
        }
        shown
        folded
        won
        rank
      }
      actions {
        name
        street
        action
        amount
      }
    }
  }
  ${CARD_FIELDS}
`;

export const ADMIN_OVERVIEW = gql`
  query AdminOverview {
    adminOverview {
      thisWeek { nights hands people newAccounts }
      lastWeek { nights hands people newAccounts }
      tables {
        id hostName clubName publicTable playing stuck hands smallBlindAmount bigBlindAmount createdAt
        players { name avatar isBot }
      }
      nights { id clubName startedAt endedAt hands people }
      clubs { id name members nights lastPlayedAt }
    }
  }
`;
