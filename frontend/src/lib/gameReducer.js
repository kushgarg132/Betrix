// plans: what the hero has asked the server to do for them. Private, so updates about the table never carry it.
const NO_PLANS = { autoAction: 'NONE', autoCallAmount: 0, autoRebuy: false, sitOutNextHand: false };
export const initialTableState = { game: null, hand: [], chat: [], showdown: null, plans: NO_PLANS, closed: false, recap: false,
  shown: {}, foldWinner: null, reactions: {} };

// Reuses `g` by reference when it already carries both array fields (every real game payload
// does, via GameFields) so `toBe` identity holds across untouched dispatches; only clones to
// backfill defaults for a partial/malformed payload.
const withGame = (state, g) => ({
  ...state,
  game: g && g.communityCards !== undefined && g.players !== undefined
    ? g
    : { ...g, communityCards: g?.communityCards || [], players: g?.players || [] },
});

/** Pure: every subscription event goes through here, so React StrictMode double-invocation is harmless. */
export function tableReducer(state, action) {
  if (action.type === 'joined') {
    // the server includes the caller's own cards, so a reload or reconnect mid-hand keeps them
    const me = action.game?.players?.find((p) => p.username === action.username);
    const plans = Object.fromEntries(Object.keys(NO_PLANS).map((k) => [k, me?.[k] ?? NO_PLANS[k]]));
    return { ...withGame(state, action.game), hand: me?.hand || [], plans };
  }
  if (action.type !== 'update') return state;

  const { type, payload } = action.update;
  switch (type) {
    case 'CARDS_DEALT':
      return Array.isArray(payload) ? { ...state, hand: payload } : state;
    case 'CHAT_MESSAGE':
      return payload ? { ...state, chat: [...state.chat, payload] } : state;
    case 'COMMUNITY_CARDS':
      return Array.isArray(payload) ? { ...state, game: { ...state.game, communityCards: payload } } : state;
    case 'PLAYER_JOINED': {
      const players = state.game?.players || [];
      if (!payload || players.some((p) => p.id === payload.id)) return state;
      return { ...state, game: { ...state.game, players: [...players, payload] } };
    }
    case 'PLAYER_ACTION':
      return withGame(state, payload?.game || payload);
    case 'AUTO_OPTIONS':
      return { ...state, plans: { ...state.plans, ...payload } };
    case 'CARDS_SHOWN':
      return { ...state, shown: { ...state.shown, [payload.playerId]: payload.cards } };
    case 'REACTION': {
      const n = (state.reactions[payload.playerId]?.n ?? 0) + 1; // the same word twice is still two reactions
      return { ...state, reactions: { ...state.reactions, [payload.playerId]: { reaction: payload.reaction, n } } };
    }
    case 'TABLE_CLOSED':
      return { ...state, closed: true, recap: !!payload?.recap };
    case 'GAME_STARTED':
      return {
        ...withGame(state, payload),
        showdown: null,
        shown: {},
        foldWinner: null,
        plans: { ...state.plans, autoAction: 'NONE', autoCallAmount: 0, sitOutNextHand: false },
      };
    case 'ROUND_STARTED':
      return { ...withGame(state, payload), showdown: null };
    case 'GAME_ENDED': {
      const g = payload?.game || payload;
      const next = withGame(state, { ...g, status: 'ENDED' });
      return {
        ...next,
        hand: [],
        // nobody called, so nobody has seen the winner's cards: they may show them (useGame's mayShow)
        foldWinner: payload?.bestHand ? null : payload?.winners?.[0]?.username ?? null,
        showdown: { game: g, winners: payload?.winners || [], bestHand: payload?.bestHand || null },
      };
    }
    case 'SHOWDOWN_SEEN':
      return { ...state, showdown: null };
    default:
      return state;
  }
}

export function heroIndex(game, username) {
  return game?.players?.findIndex((p) => p.username === username) ?? -1;
}
