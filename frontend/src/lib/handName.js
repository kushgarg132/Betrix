const RANKS = ['TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'JACK', 'QUEEN', 'KING', 'ACE'];
const value = (rank) => RANKS.indexOf(rank) + 2;
const one = (v) => RANKS[v - 2].toLowerCase();
const many = (v) => (v === 6 ? 'sixes' : `${one(v)}s`);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

const WORDS = {
  ROYAL_FLUSH: () => 'Royal flush',
  STRAIGHT_FLUSH: (v) => `Straight flush, ${one(v)} high`,
  FOUR_OF_A_KIND: (v) => `Four of a kind, ${many(v)}`,
  FULL_HOUSE: (v, w) => `Full house, ${many(v)} over ${many(w)}`,
  FLUSH: (v) => `Flush, ${one(v)} high`,
  STRAIGHT: (v) => `Straight, ${one(v)} high`,
  THREE_OF_A_KIND: (v) => `Three of a kind, ${many(v)}`,
  TWO_PAIR: (v, w) => `Two pair, ${many(v)} and ${many(w)}`,
  ONE_PAIR: (v) => `Pair of ${many(v)}`,
  HIGH_CARD: (v) => `${capital(one(v))} high`,
};

/** The highest card of a straight in these values, or 0. An ace also counts as one. */
function straightHigh(values) {
  const has = new Set(values);
  if (has.has(14)) has.add(1);
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((i) => has.has(high - i))) return high;
  }
  return 0;
}

/** Any number of cards: the best hand in them, as [rank, value, second value]. */
function best(cards) {
  const values = cards.map((c) => value(c.rank));
  const suit = cards.map((c) => c.suit).find((s) => cards.filter((c) => c.suit === s).length >= 5);
  const suited = suit ? cards.filter((c) => c.suit === suit).map((c) => value(c.rank)) : [];
  const straightFlush = straightHigh(suited);
  if (straightFlush === 14) return ['ROYAL_FLUSH'];
  if (straightFlush) return ['STRAIGHT_FLUSH', straightFlush];

  const count = (v) => values.filter((x) => x === v).length;
  const groups = [...new Set(values)].map((v) => [count(v), v]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const [[n, top]] = groups;
  if (n === 4) return ['FOUR_OF_A_KIND', top];
  if (n === 3 && groups[1]?.[0] >= 2) return ['FULL_HOUSE', top, Math.max(...groups.slice(1).filter((g) => g[0] >= 2).map((g) => g[1]))];
  if (suited.length) return ['FLUSH', Math.max(...suited)];
  const straight = straightHigh(values);
  if (straight) return ['STRAIGHT', straight];
  if (n === 3) return ['THREE_OF_A_KIND', top];
  if (n === 2 && groups[1]?.[0] === 2) return ['TWO_PAIR', top, groups[1][1]];
  return [n === 2 ? 'ONE_PAIR' : 'HIGH_CARD', top];
}

/** What you hold right now, in words. Only a label: the server decides who wins. */
export function handName(cards, board = []) {
  if (cards?.length !== 2) return '';
  const [a, b] = cards.map((c) => value(c.rank)).sort((x, y) => y - x);
  if (!board.length && a !== b) return `${capital(one(a))} and ${one(b)}`;
  const [rank, ...values] = best([...cards, ...board]);
  return WORDS[rank](...values);
}

/** The server's own result ({ rank, highCards }) in the same words. */
export function describeHand(result) {
  if (!result) return '';
  const [, ...values] = best(result.highCards);
  return WORDS[result.rank](...values);
}

/** The five cards as you would lay them out: what counts first, then high to low. */
export function layOut(cards) {
  const count = (c) => cards.filter((x) => x.rank === c.rank).length;
  return [...cards].sort((a, b) => count(b) - count(a) || value(b.rank) - value(a.rank));
}
