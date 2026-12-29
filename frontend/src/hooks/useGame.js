import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useApolloClient, useMutation, useSubscription } from '@apollo/client/react';
import { JOIN_GAME, PLAYER_ACTION, LEAVE_GAME, SIT_OUT, SIT_IN, START_HAND, SEND_CHAT, REBUY, SET_AUTO_OPTIONS, SHOW_CARDS, REACT } from '../graphql/mutations';
import { GET_GAME, GET_GAME_FOR_PLAYER, NIGHT } from '../graphql/queries';
import { GAME_UPDATED, PLAYER_UPDATED } from '../graphql/subscriptions';
import { heroIndex as findHero, initialTableState, tableReducer } from '../lib/gameReducer';

const BETTING = ['PRE_FLOP_BETTING', 'FLOP_BETTING', 'TURN_BETTING', 'RIVER_BETTING'];

/**
 * Everything the table screen needs: join, both subscriptions folded through tableReducer, the
 * hero's seat and turn, and the mutations. The acting player is always resolved server-side from
 * the auth token; nothing here sends a player id. Only `sit` takes a seat; without it this returns
 * to the seat the user already has. With `watch` there is no seat: only what the whole table sees.
 */
export function useGame(gameId, username, sit, watch = false) {
  const [state, dispatch] = useReducer(tableReducer, initialTableState);
  const [status, setStatus] = useState('joining');
  const [error, setError] = useState(null);

  const [joinGame] = useMutation(JOIN_GAME);
  const [playerAction] = useMutation(PLAYER_ACTION);
  const [leaveGame] = useMutation(LEAVE_GAME);
  const [sitOutM] = useMutation(SIT_OUT);
  const [sitInM] = useMutation(SIT_IN);
  const [startHandM] = useMutation(START_HAND);
  const [sendChatM] = useMutation(SEND_CHAT);
  const [rebuyM] = useMutation(REBUY);
  const [setAutoM] = useMutation(SET_AUTO_OPTIONS);
  const [showCardsM] = useMutation(SHOW_CARDS);
  const [reactM] = useMutation(REACT);
  const client = useApolloClient();
  const fetchTable = () => client.query(watch
    ? { query: GET_GAME, variables: { id: gameId }, fetchPolicy: 'no-cache' }
    : { query: GET_GAME_FOR_PLAYER, variables: { gameId }, fetchPolicy: 'no-cache' })
    .then(({ data }) => (watch ? data?.game : data?.gameForPlayer));
  // The table may have closed while this device was away: then its recap exists.
  const hasRecap = () => client.query({ query: NIGHT, variables: { id: gameId }, fetchPolicy: 'network-only' })
    .then(() => true, () => false);

  useEffect(() => {
    if (!gameId || !username) return;
    let cancelled = false;
    setStatus('joining');
    const table = sit
      ? joinGame({ variables: { gameId } }).then(({ data }) => data?.joinGame)
      : fetchTable().catch(() => {
        throw new Error(watch ? 'You cannot watch this table. It may have closed.' : 'You have no seat at this table. Ask for an invite link.');
      });
    table
      .then((g) => {
        if (cancelled) return;
        if (!g || (!watch && findHero(g, username) === -1)) throw new Error('Could not take a seat at this table.');
        dispatch({ type: 'joined', game: g, username });
        setStatus('ready');
      })
      .catch(async (e) => {
        const recap = await hasRecap();
        if (cancelled) return;
        setError(e.message || 'Failed to join the table.');
        setStatus(recap ? 'recap' : 'error');
      });
    return () => { cancelled = true; };
  }, [gameId, username, sit, watch]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = status === 'ready';

  // The server opens each stream, also after a reconnect, with SUBSCRIBED. Whatever happened before
  // that is gone, so fetch the table then, and again if it moved on while the answer was on its way.
  const received = useRef(0);
  const catchUp = async () => {
    const before = received.current;
    try {
      const game = await fetchTable();
      if (game) dispatch({ type: 'joined', game, username });
      if (received.current !== before) await catchUp();
    } catch {
      if (await hasRecap()) dispatch({ type: 'update', update: { type: 'TABLE_CLOSED', payload: { recap: true } } });
    }
  };
  const onUpdate = (update) => {
    if (!update) return;
    if (update.type === 'SUBSCRIBED') { catchUp(); return; }
    received.current += 1;
    dispatch({ type: 'update', update });
  };

  useSubscription(GAME_UPDATED, {
    variables: { gameId }, skip: !ready, onData: ({ data }) => onUpdate(data.data?.gameUpdated),
  });
  useSubscription(PLAYER_UPDATED, {
    variables: { gameId }, skip: !ready || watch, onData: ({ data }) => onUpdate(data.data?.playerUpdated),
  });

  const heroIndex = findHero(state.game, username);
  const hero = heroIndex >= 0 ? state.game.players[heroIndex] : null;
  const isMyTurn = !!(hero && BETTING.includes(state.game.status)
    && state.game.currentPlayerIndex === heroIndex && !hero.hasFolded && !hero.isSittingOut);

  const vars = { variables: { gameId } };
  const planned = (plans) => dispatch({ type: 'update', update: { type: 'AUTO_OPTIONS', payload: plans } });
  const actions = useMemo(() => ({
    bet: (amount) => playerAction({ variables: { gameId, input: { actionType: 'BET', amount } } }),
    check: () => playerAction({ variables: { gameId, input: { actionType: 'CHECK' } } }),
    fold: () => playerAction({ variables: { gameId, input: { actionType: 'FOLD' } } }),
    /** Resolves to true when that ended the night: the last one out sees the recap. */
    leave: () => leaveGame(vars).then(hasRecap),
    // sitting out waits for the end of a hand you are in; that wait is a private plan too
    sitOut: () => sitOutM(vars).then(() => planned({ sitOutNextHand: true })),
    sitIn: () => sitInM(vars).then(() => planned({ sitOutNextHand: false })),
    rebuy: () => rebuyM(vars),
    setAuto: ({ action, callAmount, autoRebuy }) => setAutoM({ variables: { gameId, action, callAmount, autoRebuy } })
      .then(() => planned({
        ...(action && { autoAction: action, autoCallAmount: callAmount ?? 0 }),
        ...(autoRebuy !== undefined && { autoRebuy }),
      })),
    startHand: () => startHandM(vars),
    showCards: () => showCardsM(vars),
    react: (reaction) => reactM({ variables: { gameId, reaction } }),
    sendChat: (message) => sendChatM({ variables: { gameId, message } }),
  }), [gameId]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearShowdown = useCallback(() => dispatch({ type: 'update', update: { type: 'SHOWDOWN_SEEN' } }), []);

  const mayShow = !!hero && state.foldWinner === username && !state.shown[hero.id];

  return { status, error, ...state, mayShow, clearShowdown, heroIndex, hero, isMyTurn, actions };
}
