import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ShowdownReveal from '../ShowdownReveal';

it('names the winner and the amount when everyone else folded', () => {
  render(<ShowdownReveal showdown={{ winners: [{ id: 'p1', name: 'Alice', lastWinAmount: 150 }], bestHand: null }} onDone={vi.fn()} />);
  expect(screen.getByRole('button')).toHaveTextContent('Alice wins');
  expect(screen.getByRole('button')).toHaveTextContent('150');
  expect(screen.getByRole('button')).toHaveTextContent('Everyone else folded');
});

const show = (winners, heroId) => {
  render(<ShowdownReveal heroId={heroId} showdown={{ winners, bestHand: null }} onDone={vi.fn()} />);
  return screen.getByRole('button');
};
const asha = (lastWinAmount) => ({ id: 'p1', name: 'Asha', lastWinAmount });
const ravi = (lastWinAmount) => ({ id: 'p2', name: 'Ravi', lastWinAmount });

it('says split only when they shared the pot, give or take the odd chip', () => {
  expect(show([asha(151), ravi(150)])).toHaveTextContent('Asha and Ravi split');
});

it('says who won what when they won different pots', () => {
  const result = show([asha(900), ravi(300)], 'p2');
  expect(result).toHaveTextContent('Asha wins 900, you win 300');
  expect(result).toHaveTextContent('1,200');
  expect(result).not.toHaveTextContent('split');
});
