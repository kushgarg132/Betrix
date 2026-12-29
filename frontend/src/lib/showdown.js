import { formatChips } from './utils';
import { describeHand } from './handName';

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

/** A result in words: who won, how much in all, and with what. */
export function describeResult(showdown, heroId) {
  const winners = showdown.winners || [];
  const won = winners.map((w) => w.lastWinAmount || 0);
  const you = (w) => w.id === heroId;
  // Sharing a pot leaves at most an odd chip per pot between them; anything more means different pots
  const shared = Math.max(...won) - Math.min(...won) <= 5;
  const names = !winners.length ? 'Nobody wins'
    : winners.length === 1 ? (you(winners[0]) ? 'You win' : `${winners[0].name} wins`)
      : shared ? `${winners.map((w) => (you(w) ? 'You' : w.name)).join(' and ')} split`
        : winners.map((w, i) => `${you(w) ? (i ? 'you win' : 'You win') : `${w.name} wins`} ${formatChips(won[i])}`).join(', ');
  const amount = formatChips(won.reduce((sum, n) => sum + n, 0));
  const how = showdown.bestHand ? describeHand(showdown.bestHand) : 'Everyone else folded';
  return { names, amount, how, line: `${names}${winners.length > 1 && !shared ? '' : ` ${amount}`}. ${how}` };
}
