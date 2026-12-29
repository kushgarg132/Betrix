import { gql } from '@apollo/client';
import { GAME_FIELDS } from './queries';

export const GOOGLE_LOGIN = gql`
  mutation GoogleLogin($idToken: String!, $guestToken: String) {
    googleLogin(idToken: $idToken, guestToken: $guestToken) {
      token
      type
    }
  }
`;

export const GUEST_LOGIN = gql`
  mutation GuestLogin($name: String!, $avatar: String!) {
    guestLogin(name: $name, avatar: $avatar) {
      token
      type
    }
  }
`;

export const CREATE_GAME = gql`
  mutation CreateGame($input: BlindInput!) {
    createGame(input: $input) {
      ...GameFields
    }
  }
  ${GAME_FIELDS}
`;

export const JOIN_GAME = gql`
  mutation JoinGame($gameId: ID!) {
    joinGame(gameId: $gameId) {
      ...GameFields
    }
  }
  ${GAME_FIELDS}
`;

export const DELETE_GAME = gql`
  mutation DeleteGame($gameId: ID!) {
    deleteGame(gameId: $gameId)
  }
`;

export const PLAYER_ACTION = gql`
  mutation PlayerAction($gameId: ID!, $input: PlayerActionInput!) {
    playerAction(gameId: $gameId, input: $input)
  }
`;

export const LEAVE_GAME = gql`
  mutation LeaveGame($gameId: ID!) {
    leaveGame(gameId: $gameId)
  }
`;

export const SIT_OUT = gql`
  mutation SitOut($gameId: ID!) {
    sitOut(gameId: $gameId)
  }
`;

export const SIT_IN = gql`
  mutation SitIn($gameId: ID!) {
    sitIn(gameId: $gameId)
  }
`;

export const START_HAND = gql`
  mutation StartHand($gameId: ID!) {
    startHand(gameId: $gameId)
  }
`;

export const SEND_CHAT = gql`
  mutation SendChat($gameId: ID!, $message: String!) {
    sendChat(gameId: $gameId, message: $message) {
      senderId
      senderName
      message
      timestamp
    }
  }
`;

export const ADD_BOT = gql`
  mutation AddBot($gameId: ID!, $difficulty: BotDifficulty) {
    addBot(gameId: $gameId, difficulty: $difficulty) {
      id
      username
      chips
      isBot
      botDifficulty
    }
  }
`;

export const REMOVE_BOT = gql`
  mutation RemoveBot($gameId: ID!, $botPlayerId: ID!) {
    removeBot(gameId: $gameId, botPlayerId: $botPlayerId)
  }
`;

export const SET_PAUSED = gql`
  mutation SetPaused($gameId: ID!, $paused: Boolean!) {
    setPaused(gameId: $gameId, paused: $paused)
  }
`;

export const SET_BLINDS = gql`
  mutation SetBlinds($gameId: ID!, $smallBlindAmount: Int!, $bigBlindAmount: Int!) {
    setBlinds(gameId: $gameId, smallBlindAmount: $smallBlindAmount, bigBlindAmount: $bigBlindAmount)
  }
`;

export const SET_PUBLIC_TABLE = gql`
  mutation SetPublicTable($gameId: ID!, $publicTable: Boolean!) {
    setPublicTable(gameId: $gameId, publicTable: $publicTable)
  }
`;

export const REMOVE_PLAYER = gql`
  mutation RemovePlayer($gameId: ID!, $playerId: ID!) {
    removePlayer(gameId: $gameId, playerId: $playerId)
  }
`;

export const END_NIGHT = gql`
  mutation EndNight($gameId: ID!) {
    endNight(gameId: $gameId)
  }
`;

export const REBUY = gql`
  mutation Rebuy($gameId: ID!) {
    rebuy(gameId: $gameId)
  }
`;

export const SET_AUTO_OPTIONS = gql`
  mutation SetAutoOptions($gameId: ID!, $action: AutoAction, $callAmount: Int, $autoRebuy: Boolean) {
    setAutoOptions(gameId: $gameId, action: $action, callAmount: $callAmount, autoRebuy: $autoRebuy)
  }
`;

export const CREATE_CLUB = gql`
  mutation CreateClub($name: String!) {
    createClub(name: $name) {
      id
    }
  }
`;

export const SAVE_NIGHT_AS_CLUB = gql`
  mutation SaveNightAsClub($nightId: ID!, $name: String!) {
    saveNightAsClub(nightId: $nightId, name: $name) {
      id
    }
  }
`;

export const JOIN_CLUB = gql`
  mutation JoinClub($code: String!) {
    joinClub(code: $code) {
      id
    }
  }
`;

export const LEAVE_CLUB = gql`
  mutation LeaveClub($clubId: ID!) {
    leaveClub(clubId: $clubId)
  }
`;

export const RENAME_CLUB = gql`
  mutation RenameClub($clubId: ID!, $name: String!) {
    renameClub(clubId: $clubId, name: $name)
  }
`;

export const REPLACE_CLUB_CODE = gql`
  mutation ReplaceClubCode($clubId: ID!) {
    replaceClubCode(clubId: $clubId)
  }
`;

export const REMOVE_CLUB_MEMBER = gql`
  mutation RemoveClubMember($clubId: ID!, $memberId: ID!) {
    removeClubMember(clubId: $clubId, memberId: $memberId)
  }
`;

export const HAND_OVER_CLUB = gql`
  mutation HandOverClub($clubId: ID!, $memberId: ID!) {
    handOverClub(clubId: $clubId, memberId: $memberId)
  }
`;

export const DELETE_CLUB = gql`
  mutation DeleteClub($clubId: ID!) {
    deleteClub(clubId: $clubId)
  }
`;

export const PLAY_AGAIN = gql`
  mutation PlayAgain($nightId: ID!) {
    playAgain(nightId: $nightId) {
      id
    }
  }
`;

export const SHOW_CARDS = gql`
  mutation ShowCards($gameId: ID!) {
    showCards(gameId: $gameId)
  }
`;

export const REACT = gql`
  mutation React($gameId: ID!, $reaction: Reaction!) {
    react(gameId: $gameId, reaction: $reaction)
  }
`;
