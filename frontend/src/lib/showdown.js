export const cardKey = (c) => `${c.rank}-${c.suit}`;

export const HAND_RANK_LABEL = {
  HIGH_CARD: 'High card', ONE_PAIR: 'Pair', TWO_PAIR: 'Two pair', THREE_OF_A_KIND: 'Three of a kind',
  STRAIGHT: 'Straight', FLUSH: 'Flush', FULL_HOUSE: 'Full house', FOUR_OF_A_KIND: 'Four of a kind',
  STRAIGHT_FLUSH: 'Straight flush', ROYAL_FLUSH: 'Royal flush',
};

/** The cards to lift. Null when everyone else folded: the backend sends no bestHand then. */
export function showdownHighlight(showdown) {
  const cards = showdown?.bestHand?.highCards;
  return cards?.length ? new Set(cards.map(cardKey)) : null;
}

export function winnerIds(showdown) {
  return new Set((showdown?.winners || []).map((w) => w.id));
}
