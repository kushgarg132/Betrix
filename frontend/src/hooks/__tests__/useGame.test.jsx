import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ streams: [], query: vi.fn(), join: vi.fn() }));
vi.mock('@apollo/client/react', () => {
  const client = { query: h.query };
  return { useApolloClient: () => client, useMutation: () => [h.join], useSubscription: (_, o) => { h.streams.push(o); } };
});

import { useGame } from '../useGame';

/** An update on the table's public stream. */
const send = (type, payload) => h.streams.at(-2).onData({ data: { data: { gameUpdated: { type, payload } } } });
const state = (pot, hand = []) => ({ id: 'g1', pot, communityCards: [], players: [{ id: 'p1', username: 'alice', hand }] });

it('catches up with the table once its stream is listening', async () => {
  const hand = [{ suit: 'HEARTS', rank: 'ACE' }];
  h.join.mockResolvedValue({ data: { joinGame: state(10) } });
  h.query.mockResolvedValue({ data: { gameForPlayer: state(500, hand) } });
  const { result } = renderHook(() => useGame('g1', 'alice', true));
  await waitFor(() => expect(result.current.status).toBe('ready'));

  await act(async () => { send('SUBSCRIBED'); });

  await waitFor(() => expect(result.current.game.pot).toBe(500));
  expect(result.current.hand).toEqual(hand);
});

it('fetches again when the table moved on while it was fetching', async () => {
  h.join.mockResolvedValue({ data: { joinGame: state(10) } });
  const { result } = renderHook(() => useGame('g1', 'alice', true));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let answer;
  h.query.mockReset();
  h.query.mockReturnValueOnce(new Promise((r) => { answer = r; }));
  h.query.mockResolvedValue({ data: { gameForPlayer: state(300) } });

  await act(async () => { send('SUBSCRIBED'); });
  await act(async () => { send('PLAYER_ACTION', state(300)); answer({ data: { gameForPlayer: state(100) } }); });

  await waitFor(() => expect(result.current.game.pot).toBe(300));
  expect(h.query).toHaveBeenCalledTimes(2);
});

it('does not take a seat by itself: without asking to sit it only returns to a seat you have', async () => {
  h.join.mockClear();
  h.query.mockResolvedValue({ data: { gameForPlayer: state(70) } });
  const { result } = renderHook(() => useGame('g1', 'alice', false));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.game.pot).toBe(70);
  expect(h.join).not.toHaveBeenCalled();
});

it('watches without a seat, and only listens to what the whole table hears', async () => {
  h.join.mockClear();
  h.streams.length = 0;
  h.query.mockReset();
  h.query.mockResolvedValue({ data: { game: state(40) } });
  const { result } = renderHook(() => useGame('g1', 'mina', false, true));
  await waitFor(() => expect(result.current.status).toBe('ready'));

  expect(result.current.heroIndex).toBe(-1);
  expect(h.join).not.toHaveBeenCalled();
  expect(h.streams.at(-2).skip).toBe(false);
  expect(h.streams.at(-1).skip).toBe(true);
});
