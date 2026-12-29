import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ listeners: {}, query: vi.fn(), join: vi.fn() }));
vi.mock('@/api/apolloClient', () => ({
  wsClient: { on: (e, cb) => { h.listeners[e] = cb; return () => { delete h.listeners[e]; }; } },
}));
vi.mock('@apollo/client/react', () => {
  const client = { query: h.query };
  return { useApolloClient: () => client, useMutation: () => [h.join], useSubscription: () => {} };
});

import { useGame } from '../useGame';

const state = (pot, hand = []) => ({ id: 'g1', pot, communityCards: [], players: [{ id: 'p1', username: 'alice', hand }] });

it('catches up with the table after the connection comes back', async () => {
  const hand = [{ suit: 'HEARTS', rank: 'ACE' }];
  h.join.mockResolvedValue({ data: { joinGame: state(10) } });
  h.query.mockResolvedValue({ data: { gameForPlayer: state(500, hand) } });
  const { result } = renderHook(() => useGame('g1', 'alice'));
  await waitFor(() => expect(result.current.status).toBe('ready'));

  await act(async () => { h.listeners.connected(); });

  await waitFor(() => expect(result.current.game.pot).toBe(500));
  expect(result.current.hand).toEqual(hand);
});
