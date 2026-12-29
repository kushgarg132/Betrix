import { describe, expect, it } from 'vitest';
import { describeHand, handName, layOut } from '../handName';

const RANKS = { A: 'ACE', K: 'KING', Q: 'QUEEN', J: 'JACK', T: 'TEN', 9: 'NINE', 8: 'EIGHT', 7: 'SEVEN', 6: 'SIX', 5: 'FIVE', 4: 'FOUR', 3: 'THREE', 2: 'TWO' };
const SUITS = { s: 'SPADES', h: 'HEARTS', d: 'DIAMONDS', c: 'CLUBS' };
const cards = (text) => text.split(' ').filter(Boolean).map(([r, s]) => ({ rank: RANKS[r], suit: SUITS[s] }));

const HANDS = [
  ['Qs 9s', 'Ks Th 4c Jd', 'Straight, king high'],
  ['As 2h', '3c 4d 5s Ks Kh', 'Straight, five high'],
  ['Ks Kh', 'Kd 4c 4h', 'Full house, kings over fours'],
  ['Ks Kh', 'Kd 4c 4h 4s 2c', 'Full house, kings over fours'],
  ['Ah 7s', 'Ac 7d 6s 6h 2c', 'Two pair, aces and sevens'],
  ['As 2s', '5s 9s Js Kh', 'Flush, ace high'],
  ['As Ks', 'Qs Js Ts 2h', 'Royal flush'],
  ['9s 8s', '7s 6s 5s As Kh', 'Straight flush, nine high'],
  ['6s 6h', '6d 6c Kh', 'Four of a kind, sixes'],
  ['2s 2h', '2d Kc 9h', 'Three of a kind, twos'],
  ['As Ah', '2c 7d 9s', 'Pair of aces'],
  ['As Kh', '2c 7d 9s', 'Ace high'],
  // a flush and a straight that are not the same five cards
  ['2s 9s', 'Ks Qs Js Th Ad', 'Flush, king high'],
];

describe('handName', () => {
  it.each(HANDS)('%s on %s is %s', (hole, board, name) => {
    expect(handName(cards(hole), cards(board))).toBe(name);
    expect(handName(cards(hole).reverse(), cards(board).reverse())).toBe(name);
  });

  it('names what you hold before the flop', () => {
    expect(handName(cards('6c 6d'), [])).toBe('Pair of sixes');
    expect(handName(cards('Kh As'), [])).toBe('Ace and king');
    expect(handName(cards('4h 9s'), undefined)).toBe('Nine and four');
  });

  it('is empty without two cards', () => {
    expect(handName([], cards('Kd 4c 4h'))).toBe('');
    expect(handName(undefined, [])).toBe('');
  });

  it('words a result from the server the same way', () => {
    expect(describeHand({ rank: 'FULL_HOUSE', highCards: cards('Ks Kh Kd 4c 4h') })).toBe('Full house, kings over fours');
    expect(describeHand({ rank: 'STRAIGHT', highCards: cards('As 5s 4d 3c 2h') })).toBe('Straight, five high');
    expect(describeHand({ rank: 'ONE_PAIR', highCards: cards('6s 6h Ad Kc 2h') })).toBe('Pair of sixes');
    expect(describeHand(null)).toBe('');
  });
});

it('lays a hand out with what counts first', () => {
  const cards = [['ACE', 'CLUBS'], ['FOUR', 'HEARTS'], ['KING', 'SPADES'], ['FOUR', 'CLUBS'], ['TWO', 'CLUBS']].map(([rank, suit]) => ({ rank, suit }));
  expect(layOut(cards).map((c) => c.rank)).toEqual(['FOUR', 'FOUR', 'ACE', 'KING', 'TWO']);
});
