import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TableScene from '../TableScene';

const card = (rank, suit) => ({ rank, suit });
const player = (id, more) => ({ id, username: id, name: id, chips: 10000, ...more });
const game = {
  code: 'HK4P9T', status: 'TURN_BETTING', pot: 1450, bigBlindAmount: 100, maxPlayers: 6,
  communityCards: [card('KING', 'SPADES'), card('TEN', 'HEARTS'), card('FOUR', 'CLUBS'), card('JACK', 'DIAMONDS')],
  players: [
    player('You'), player('Asha', { hasFolded: true }), player('Dev', { isAllIn: true, chips: 0 }),
    player('Zoya', { isSittingOut: true }), player('Robo', { isBot: true, chips: 1250000 }), player('Ravi'),
  ],
  currentPlayerIndex: 0, dealerPosition: 5, smallBlindUserId: 'Asha', bigBlindUserId: 'Dev',
  currentBettingRound: { bets: { Ravi: 400 } },
};
const hand = [card('QUEEN', 'SPADES'), card('NINE', 'SPADES')];
const seat = (name) => within(screen.getByRole('group', { name }));

describe('TableScene', () => {
  it('shows your cards once, and tells you what everyone is doing in words', () => {
    render(<TableScene game={game} heroIndex={0} hand={hand} />);
    expect(screen.getAllByRole('img', { name: 'Queen of spades' })).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'You' })).not.toBeInTheDocument();
    expect(seat('Asha').getByText('Folded')).toBeInTheDocument();
    expect(seat('Dev').getByText('All in')).toBeInTheDocument();
    expect(seat('Zoya').getByText('Away')).toBeInTheDocument();
    expect(seat('Robo').getByText('bot')).toBeInTheDocument();
    expect(seat('Robo').getByText('1.25M')).toBeInTheDocument();
    expect(seat('Ravi').getByLabelText('Dealer')).toBeInTheDocument();
    expect(seat('Ravi').getByLabelText('Bet 400')).toBeInTheDocument();
    expect(seat('Asha').getByLabelText('Small blind')).toBeInTheDocument();
    expect(seat('Dev').getByLabelText('Big blind')).toBeInTheDocument();
    expect(screen.getByText('1,450')).toBeInTheDocument();
  });

  it('has no dealer until cards are dealt', () => {
    render(<TableScene game={{ ...game, status: 'WAITING', communityCards: [] }} heroIndex={0} hand={[]} />);
    expect(screen.queryByLabelText('Dealer')).not.toBeInTheDocument();
  });

  it('puts the result where the pot was, and turns the winning hand up', () => {
    const winners = [{ id: 'Ravi', name: 'Ravi', lastWinAmount: 2300 }];
    const bestHand = { rank: 'ONE_PAIR', highCards: [card('KING', 'SPADES'), card('KING', 'HEARTS'), card('JACK', 'DIAMONDS'), card('TEN', 'HEARTS'), card('TWO', 'CLUBS')] };
    const shownGame = { ...game, players: game.players.map((p) => (p.id === 'Ravi' ? { ...p, hand: [card('KING', 'HEARTS'), card('TWO', 'CLUBS')] } : p)) };
    render(<TableScene game={game} heroIndex={0} hand={[]} showdown={{ game: shownGame, winners, bestHand }} onShowdownDone={vi.fn()} />);
    expect(screen.queryByText('1,450')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ravi wins 2,300.*pair of kings/i })).toBeInTheDocument();
    expect(seat('Ravi').getByRole('img', { name: 'King of hearts' })).toBeInTheDocument();
  });

  it('gives a watcher a view of everyone and no cards', () => {
    render(<TableScene game={game} heroIndex={-1} hand={[]} />);
    expect(screen.getByRole('group', { name: 'You' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Queen of spades' })).not.toBeInTheDocument();
  });

  it('shows the code while the table waits for a second player', () => {
    render(<TableScene game={{ ...game, status: 'WAITING', pot: 0, communityCards: [], players: [player('You')] }} heroIndex={0} hand={[]} />);
    expect(screen.getByText('HK4P9T')).toBeInTheDocument();
  });
});
