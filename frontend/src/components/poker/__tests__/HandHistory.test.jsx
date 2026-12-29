import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing/react';
import { expect, it } from 'vitest';
import { HANDS } from '@/graphql/queries';
import HandHistory from '../HandHistory';

const card = (rank) => ({ __typename: 'Card', rank, suit: 'SPADES' });
const player = (name, extra) => ({
  __typename: 'HandPlayer', name, avatar: null, isYou: false, cards: [], shown: false, folded: true, won: 0, rank: null, ...extra,
});
const hand = (number) => ({
  __typename: 'Hand', number, endedAt: '2026-12-29T18:00:00Z', board: [card('ACE'), card('KING'), card('TWO')], pot: 700,
  players: [player('Asha', { won: 700, folded: false }), player('Ravi', { isYou: true, cards: [card('TEN'), card('NINE')] })],
  actions: [
    { __typename: 'HandAction', name: 'Asha', street: 'PRE_FLOP', action: 'RAISE', amount: 300 },
    { __typename: 'HandAction', name: 'Ravi', street: 'FLOP', action: 'FOLD', amount: 0 },
  ],
});
const page = (before, numbers) => ({ request: { query: HANDS, variables: { gameId: 'g1', before } }, result: { data: { hands: numbers.map(hand) } } });

it('lists hands, opens one, and fetches earlier ones', async () => {
  render(<MockedProvider mocks={[page(null, [22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]), page(3, [2, 1])]}><HandHistory gameId="g1" /></MockedProvider>);
  expect((await screen.findAllByText(/Asha won 700/)).length).toBe(20);

  await userEvent.click(screen.getByText('Hand 22'));
  expect(screen.getAllByText(/Asha raises to 300/)[0]).toBeInTheDocument();
  expect(screen.getAllByText(/Ravi folds/)[0]).toBeInTheDocument();
  expect(screen.getAllByText(/cards not shown/i)[0]).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: /earlier hands/i }));
  expect(await screen.findByText('Hand 1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /earlier hands/i })).not.toBeInTheDocument();
});
