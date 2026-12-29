import { describe, expect, it } from 'vitest';
import { initialTableState, tableReducer } from '../gameReducer';

const game = { id: 'g1', communityCards: [], players: [{ id: 'p1', username: 'asha' }, { id: 'p2', username: 'ravi' }] };
const send = (state, type, payload) => tableReducer(state, { type: 'update', update: { type, payload } });
const joined = tableReducer(initialTableState, { type: 'joined', game, username: 'asha' });
const asha = { id: 'p1', username: 'asha' };

describe('table life', () => {
  it('offers to show cards only after everyone else folded, until the next hand', () => {
    const won = send(joined, 'GAME_ENDED', { game, winners: [asha], bestHand: null });
    expect(won.foldWinner).toBe('asha');
    expect(send(won, 'GAME_STARTED', game).foldWinner).toBeNull();
    expect(send(joined, 'GAME_ENDED', { game, winners: [asha], bestHand: { rank: 'FLUSH' } }).foldWinner).toBeNull();
  });

  it('keeps shown cards on the table until the next hand', () => {
    const cards = [{ rank: 'ACE', suit: 'SPADES' }];
    const shown = send(joined, 'CARDS_SHOWN', { playerId: 'p1', cards });
    expect(shown.shown).toEqual({ p1: cards });
    expect(send(shown, 'GAME_STARTED', game).shown).toEqual({});
  });

  it('keeps the last reaction of each player, and tells a repeat apart', () => {
    const one = send(joined, 'REACTION', { playerId: 'p2', reaction: 'WOW' });
    const two = send(one, 'REACTION', { playerId: 'p2', reaction: 'WOW' });
    expect(two.reactions.p2.reaction).toBe('WOW');
    expect(two.reactions.p2.n).not.toBe(one.reactions.p2.n);
  });
});
